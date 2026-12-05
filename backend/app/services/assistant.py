import ast
import asyncio
import json
import logging
import operator
import re
from typing import Any, Optional
import httpx

from app.config import get_settings
from app.schemas import (
    AssistantAction,
    AssistantRequest,
    AssistantResponse,
    AssistantSource,
    PlaceResult,
)
from app.services.geospatial import GeospatialProviderError, get_geospatial_provider

logger = logging.getLogger("easymaps.assistant")

_SAFE_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
    ast.USub: operator.neg,
    ast.UAdd: operator.pos,
}


def _eval_ast(node: ast.AST) -> float:
    if isinstance(node, ast.Expression):
        return _eval_ast(node.body)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.UnaryOp) and type(node.op) in _SAFE_OPS:
        return _SAFE_OPS[type(node.op)](_eval_ast(node.operand))
    if isinstance(node, ast.BinOp) and type(node.op) in _SAFE_OPS:
        left = _eval_ast(node.left)
        right = _eval_ast(node.right)
        if isinstance(node.op, ast.Pow) and abs(right) > 100:
            raise ValueError("Exponent too large")
        return _SAFE_OPS[type(node.op)](left, right)
    raise ValueError("Unsupported math expression")


def try_evaluate_math(text: str) -> Optional[str]:
    cleaned = text.strip().lower()
    # Percentage: "15% of 200"
    pct = re.match(r"^(?:what\s+is\s+)?(\d+(?:\.\d+)?)\s*%\s+of\s+(\d+(?:\.\d+)?)\??$", cleaned)
    if pct:
        a, b = float(pct.group(1)), float(pct.group(2))
        val = (a / 100.0) * b
        formatted = int(val) if val.is_integer() else round(val, 4)
        return f"{a:g}% of {b:g} = **{formatted}**"

    expr = re.sub(r"^(?:calculate|compute|what\s+is|solve|evaluate)\s+", "", cleaned).rstrip("?=")
    expr = expr.replace("×", "*").replace("÷", "/").replace("^", "**")
    if not re.fullmatch(r"[0-9+\-*/().%\s]+", expr):
        return None
    if not any(op in expr for op in ("+", "-", "*", "/", "%")):
        return None
    try:
        tree = ast.parse(expr, mode="eval")
        val = _eval_ast(tree)
        formatted = int(val) if float(val).is_integer() else round(val, 6)
        return f"{expr.strip()} = **{formatted}**"
    except Exception:
        return None


def _format_dist(meters: float) -> str:
    if meters < 1000:
        return f"{round(meters)} m"
    return f"{meters / 1000:.1f} km"


def _format_dur(seconds: float) -> str:
    mins = max(1, round(seconds / 60))
    if mins < 60:
        return f"{mins} min"
    hrs, rem = divmod(mins, 60)
    return f"{hrs} hr {rem} min" if rem else f"{hrs} hr"


async def fetch_weather(lat: float, lng: float) -> Optional[dict[str, Any]]:
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={"latitude": lat, "longitude": lng, "current_weather": "true"},
            )
            resp.raise_for_status()
            return resp.json().get("current_weather")
    except Exception as exc:
        logger.warning("Weather lookup failed: %s", exc)
        return None


def _clean_knowledge_query(raw: str) -> str:
    q = raw.strip().rstrip("?.!")
    prefixes = [
        r"^(?:can you\s+)?(?:please\s+)?tell me about\s+",
        r"^(?:what|who|where|when|why|how)\s+(?:is|are|was|were|did|does|do)\s+(?:the\s+)?",
        r"^(?:explain|define|describe|meaning of|about)\s+",
        r"^(?:who\s+invented|who\s+discovered|who\s+wrote|who\s+founded)\s+(?:the\s+)?",
    ]
    for pat in prefixes:
        q2 = re.sub(pat, "", q, flags=re.IGNORECASE).strip()
        if len(q2) >= 2:
            q = q2
    return q


async def lookup_open_knowledge(query: str, lang_code: str = "en") -> tuple[Optional[str], list[AssistantSource]]:
    headers = {"User-Agent": "EasyMaps/1.0 (https://easymaps.in; contact@easymaps.in)"}
    search_term = _clean_knowledge_query(query)
    sources: list[AssistantSource] = []

    async def _wiki_lookup(wiki_lang: str) -> Optional[tuple[str, str, str]]:
        try:
            async with httpx.AsyncClient(timeout=8.0, headers=headers) as client:
                s_resp = await client.get(
                    f"https://{wiki_lang}.wikipedia.org/w/api.php",
                    params={
                        "action": "query",
                        "list": "search",
                        "srsearch": search_term,
                        "format": "json",
                        "srlimit": 2,
                    },
                )
                s_resp.raise_for_status()
                hits = s_resp.json().get("query", {}).get("search", [])
                if not hits:
                    return None
                title = hits[0]["title"]
                sum_resp = await client.get(
                    f"https://{wiki_lang}.wikipedia.org/api/rest_v1/page/summary/{title.replace(' ', '_')}"
                )
                if sum_resp.status_code != 200:
                    return None
                summary = sum_resp.json()
                extract = (summary.get("extract") or "").strip()
                page_url = (
                    summary.get("content_urls", {}).get("desktop", {}).get("page")
                    or f"https://{wiki_lang}.wikipedia.org/wiki/{title.replace(' ', '_')}"
                )
                if extract:
                    return (title, extract, page_url)
        except Exception:
            return None
        return None

    async def _ddg_lookup() -> Optional[tuple[str, str, str]]:
        try:
            async with httpx.AsyncClient(timeout=8.0, headers=headers) as client:
                resp = await client.get(
                    "https://api.duckduckgo.com/",
                    params={"q": query, "format": "json", "no_html": "1", "skip_disambig": "1"},
                )
                resp.raise_for_status()
                data = resp.json()
                answer = (data.get("AbstractText") or data.get("Answer") or "").strip()
                url = (data.get("AbstractURL") or "").strip()
                heading = (data.get("Heading") or search_term).strip()
                if answer:
                    return (heading, answer, url)
        except Exception:
            return None
        return None

    wiki_langs = [lang_code] if lang_code in ("hi", "mr", "ta", "te", "bn", "gu", "kn", "ml", "pa", "ur", "or", "as", "ne", "sa") else []
    if "en" not in wiki_langs:
        wiki_langs.append("en")

    ddg_task = asyncio.create_task(_ddg_lookup())
    wiki_tasks = [asyncio.create_task(_wiki_lookup(wl)) for wl in wiki_langs]
    results = await asyncio.gather(ddg_task, *wiki_tasks, return_exceptions=True)

    ddg_res = results[0] if not isinstance(results[0], Exception) else None
    wiki_res_list = [r for r in results[1:] if r and not isinstance(r, Exception)]

    if ddg_res:
        heading, text, url = ddg_res
        if url:
            sources.append(AssistantSource(title=f"DuckDuckGo — {heading}", url=url))
        return (text, sources)

    if wiki_res_list:
        title, extract, url = wiki_res_list[0]
        sources.append(AssistantSource(title=f"Wikipedia — {title}", url=url))
        return (extract, sources)

    return (None, [])


def _detect_nearby_category(text: str) -> Optional[str]:
    low = text.lower()
    mapping = [
        ("hospital", ("hospital", "clinic", "doctor", "medical emergency", "अस्पताल", "रुग्णालय", "மருத்துவமனை")),
        ("railway", ("railway", "train station", "metro station", "रेलवे", "स्टेशन")),
        ("bus", ("bus stop", "bus stand", "bus station", "बस")),
        ("airport", ("airport", "flight", "हवाई अड्डा", "विमानतळ")),
        ("restaurant", ("restaurant", "food", "eat", "hotel", "dhaba", "रेस्तरां")),
        ("atm", ("atm", "cash", "bank", "एटीएम")),
        ("petrol", ("petrol", "fuel", "diesel", "cng", "gas station", "पेट्रोल")),
        ("pharmacy", ("pharmacy", "chemist", "medicine", "medical store", "दवा")),
    ]
    for cat, kws in mapping:
        if any(k in low for k in kws):
            return cat
    return None


async def _run_knowledge_tools_agent(
    req: AssistantRequest,
    provider: Any = None,
) -> AssistantResponse:
    msg = req.message.strip()
    low = msg.lower()
    provider = provider or get_geospatial_provider()

    # 1. Math & calculations
    math_ans = try_evaluate_math(msg)
    if math_ans:
        return AssistantResponse(
            reply=math_ans,
            mode="knowledge_tools",
            provider="calculator",
        )

    # 2. Greetings / capabilities
    if re.fullmatch(r"(hi|hello|hey|namaste|namaskar|salam|vanakkam|hola)[!.\s]*", low):
        return AssistantResponse(
            reply=(
                "Namaste! I am your EasyMaps Assistant. Ask me anything—routes by car, walk, bus, or train, "
                "nearby hospitals/stations/ATMs, live weather, calculations, or general knowledge questions!"
            ),
            mode="knowledge_tools",
            provider="easymaps",
        )

    # 3. Weather queries
    if any(w in low for w in ("weather", "temperature", "forecast", "climate", "rain")):
        city_match = re.search(r"(?:weather|temperature|forecast)\s+(?:in|at|for|of)\s+([a-zA-Z\s,]+)", msg, re.IGNORECASE)
        lat, lng, label = req.user_lat, req.user_lng, "your location"
        if city_match:
            city_name = city_match.group(1).strip().rstrip("?")
            try:
                places = await provider.search_places(city_name, req.user_lat, req.user_lng, limit=1)
                if places:
                    lat, lng, label = places[0].latitude, places[0].longitude, places[0].name
            except GeospatialProviderError:
                pass
        elif req.destination_lat is not None and req.destination_lng is not None:
            lat, lng, label = req.destination_lat, req.destination_lng, req.destination_name or "selected destination"

        if lat is not None and lng is not None:
            w = await fetch_weather(lat, lng)
            if w:
                temp = w.get("temperature")
                wind = w.get("windspeed")
                return AssistantResponse(
                    reply=f"Current weather in **{label}**: **{temp}°C**, wind speed **{wind} km/h**.",
                    mode="knowledge_tools",
                    provider="open-meteo",
                    sources=[AssistantSource(title="Open-Meteo Live Weather", url="https://open-meteo.com")],
                )

    # 4. Route / distance queries ("distance from X to Y", "bus to Dadar", "train from Kalyan to Pune")
    route_between = re.search(
        r"(?:distance|route|way|travel|go|bus|train|drive|walk)\s+(?:from\s+)?(.+?)\s+to\s+(.+?)(?:\?|$)",
        msg,
        re.IGNORECASE,
    )
    if route_between and any(k in low for k in ("distance", "route", "how far", "bus", "train", "drive", "walk", "travel", "way to", "go to")):
        part_a = route_between.group(1).strip()
        part_b = route_between.group(2).strip().rstrip("?.!")
        mode = "train" if "train" in low else "bus" if "bus" in low else "walking" if "walk" in low else "driving"
        try:
            dest_hits = await provider.search_places(part_b, req.user_lat, req.user_lng, limit=1)
            if dest_hits:
                dest = dest_hits[0]
                o_lat, o_lng, o_name = req.user_lat, req.user_lng, "Your Location"
                # If part_a looks like a named place (not "me" / "here" / "how to")
                if len(part_a) >= 2 and not re.search(r"\b(me|here|current|how|way)\b", part_a, re.I):
                    orig_hits = await provider.search_places(part_a, req.user_lat, req.user_lng, limit=1)
                    if orig_hits:
                        o_lat, o_lng, o_name = orig_hits[0].latitude, orig_hits[0].longitude, orig_hits[0].name

                if o_lat is not None and o_lng is not None:
                    routes = await provider.calculate_routes(o_lat, o_lng, dest.latitude, dest.longitude, travel_mode=mode, alternatives=False)
                    r = routes[0]
                    return AssistantResponse(
                        reply=(
                            f"**{mode.title()}** from **{o_name}** to **{dest.name}**: "
                            f"**{_format_dist(r.distance_meters)}**, estimated time **{_format_dur(r.duration_seconds)}** ({r.summary})."
                        ),
                        mode="knowledge_tools",
                        provider=provider.name,
                        actions=[
                            AssistantAction(
                                type="select_place",
                                label=f"Open route to {dest.name}",
                                place=dest,
                                travel_mode=mode,
                            )
                        ],
                    )
                return AssistantResponse(
                    reply=f"Found **{dest.name}** ({dest.display_name}). Enable GPS or set a starting location to calculate the {mode} route.",
                    mode="knowledge_tools",
                    provider=provider.name,
                    actions=[AssistantAction(type="select_place", label=f"Select {dest.name}", place=dest, travel_mode=mode)],
                )
        except GeospatialProviderError:
            pass

    # 5. Nearby essentials queries ("nearest hospital", "atms near Pune")
    nearby_cat = _detect_nearby_category(msg)
    if nearby_cat and any(k in low for k in ("near", "nearest", "nearby", "find", "closest", "around", "show")):
        ref_lat = req.destination_lat if req.destination_lat is not None else req.user_lat
        ref_lng = req.destination_lng if req.destination_lng is not None else req.user_lng
        ref_name = req.destination_name or "your location"

        near_match = re.search(r"(?:near|around|in)\s+([a-zA-Z0-9\s,]+?)(?:\?|$)", msg, re.IGNORECASE)
        if near_match and near_match.group(1).strip().lower() not in ("me", "here", "my location"):
            place_q = near_match.group(1).strip()
            try:
                hits = await provider.search_places(place_q, req.user_lat, req.user_lng, limit=1)
                if hits:
                    ref_lat, ref_lng, ref_name = hits[0].latitude, hits[0].longitude, hits[0].name
            except GeospatialProviderError:
                pass

        if ref_lat is not None and ref_lng is not None:
            try:
                places = await provider.nearby_places(ref_lat, ref_lng, nearby_cat, limit=5)
                if places:
                    top_lines = "\n".join(
                        f"- **{p.name}** ({_format_dist(p.distance_meters or 0)})" for p in places[:3]
                    )
                    return AssistantResponse(
                        reply=f"Nearest **{nearby_cat}** places around **{ref_name}**:\n{top_lines}",
                        mode="knowledge_tools",
                        provider=provider.name,
                        actions=[
                            AssistantAction(
                                type="select_place",
                                label=f"Go to {places[0].name}",
                                place=places[0],
                            )
                        ],
                    )
            except GeospatialProviderError:
                pass

    # 6. General knowledge / any random question via Wikipedia & DuckDuckGo
    answer_text, sources = await lookup_open_knowledge(msg, req.language_code)
    if answer_text:
        return AssistantResponse(
            reply=answer_text,
            mode="knowledge_tools",
            provider="wikipedia+duckduckgo",
            sources=sources,
        )

    return AssistantResponse(
        reply=(
            "I couldn't find a direct encyclopedia or map match for that phrasing. "
            "Try rephrasing with key topic words (e.g., 'Who is...', 'Distance from A to B', 'Weather in Pune', "
            "'Nearest hospital'), or configure GEMINI_API_KEY / OPENAI_API_KEY / AI_GATEWAY_API_KEY on the server for full conversational AI."
        ),
        mode="knowledge_tools",
        provider="easymaps",
    )


async def _run_llm_agent(
    req: AssistantRequest,
    provider: Any = None,
) -> Optional[AssistantResponse]:
    settings = get_settings()
    gemini_key = settings.GEMINI_API_KEY or settings.GOOGLE_GENERATIVE_AI_API_KEY
    openai_compat_key = settings.AI_GATEWAY_API_KEY or settings.OPENAI_API_KEY or settings.GROQ_API_KEY

    if not gemini_key and not openai_compat_key:
        return None

    provider = provider or get_geospatial_provider()
    # Gather optional live context if the user has GPS or destination selected
    context_lines = [
        f"User preferred language code: {req.language_code}. Always reply in that language when possible.",
        "You are EasyMaps AI Assistant: helpful, concise, accurate, and able to answer ANY general knowledge, travel, math, or navigation question.",
    ]
    if req.user_lat is not None and req.user_lng is not None:
        context_lines.append(f"User GPS coordinates: {req.user_lat:.5f}, {req.user_lng:.5f}.")
    if req.destination_name:
        context_lines.append(f"Selected destination: {req.destination_name} ({req.destination_lat}, {req.destination_lng}).")

    # Pre-fetch real map context if question mentions a place/nearby/weather so LLM stays grounded
    actions: list[AssistantAction] = []
    sources: list[AssistantSource] = []
    nearby_cat = _detect_nearby_category(req.message)
    if nearby_cat and req.user_lat is not None and req.user_lng is not None:
        try:
            ref_lat = req.destination_lat if req.destination_lat is not None else req.user_lat
            ref_lng = req.destination_lng if req.destination_lng is not None else req.user_lng
            near = await provider.nearby_places(ref_lat, ref_lng, nearby_cat, limit=3)
            if near:
                context_lines.append(
                    "Live OSM nearby results: "
                    + json.dumps([{"name": p.name, "distance_m": p.distance_meters, "address": p.display_name} for p in near])
                )
                actions.append(AssistantAction(type="select_place", label=f"Navigate to {near[0].name}", place=near[0]))
        except Exception:
            pass

    system_prompt = "\n".join(context_lines)

    # Prefer OpenAI-compatible (AI Gateway / OpenAI / Groq) if configured
    if openai_compat_key:
        if settings.AI_GATEWAY_API_KEY:
            url = "https://ai-gateway.vercel.sh/v1/chat/completions"
            model = "openai/gpt-4o-mini"
            prov_name = "vercel-ai-gateway"
        elif settings.OPENAI_API_KEY:
            url = "https://api.openai.com/v1/chat/completions"
            model = "gpt-4o-mini"
            prov_name = "openai"
        else:
            url = "https://api.groq.com/openai/v1/chat/completions"
            model = "llama-3.3-70b-versatile"
            prov_name = "groq"

        messages = [{"role": "system", "content": system_prompt}]
        for h in req.history[-8:]:
            messages.append({"role": h.role, "content": h.content})
        messages.append({"role": "user", "content": req.message})

        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    url,
                    headers={"Authorization": f"Bearer {openai_compat_key}", "Content-Type": "application/json"},
                    json={"model": model, "messages": messages, "temperature": 0.4},
                )
                resp.raise_for_status()
                data = resp.json()
                text = data["choices"][0]["message"]["content"].strip()
                return AssistantResponse(reply=text, mode="llm", provider=prov_name, sources=sources, actions=actions)
        except Exception as exc:
            logger.warning("LLM provider %s failed, falling back to knowledge tools: %s", prov_name, exc)

    # Google Gemini API
    if gemini_key:
        contents = []
        for h in req.history[-8:]:
            contents.append({"role": "user" if h.role == "user" else "model", "parts": [{"text": h.content}]})
        contents.append({"role": "user", "parts": [{"text": req.message}]})
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={gemini_key}",
                    json={
                        "system_instruction": {"parts": [{"text": system_prompt}]},
                        "contents": contents,
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                return AssistantResponse(reply=text, mode="llm", provider="gemini", sources=sources, actions=actions)
        except Exception as exc:
            logger.warning("Gemini API failed, falling back to knowledge tools: %s", exc)

    return None


async def answer_user_question(
    req: AssistantRequest,
    provider: Any = None,
) -> AssistantResponse:
    llm_response = await _run_llm_agent(req, provider=provider)
    if llm_response is not None:
        return llm_response
    return await _run_knowledge_tools_agent(req, provider=provider)
