import ast
import asyncio
import datetime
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


def try_unit_conversion(text: str) -> Optional[str]:
    cleaned = text.strip().lower().rstrip("?.!")
    m = re.match(
        r"^(?:convert\s+|what\s+is\s+)?(-?\d+(?:\.\d+)?)\s*([a-zA-Z°]+)\s+(?:to|in|into)\s+([a-zA-Z°]+)$",
        cleaned,
    )
    if not m:
        return None
    val = float(m.group(1))
    u_from = m.group(2).replace("°", "")
    u_to = m.group(3).replace("°", "")

    aliases = {
        "km": "km", "kilometer": "km", "kilometers": "km", "kilometre": "km", "kilometres": "km",
        "m": "m", "meter": "m", "meters": "m", "metre": "m", "metres": "m",
        "mi": "mi", "mile": "mi", "miles": "mi",
        "ft": "ft", "foot": "ft", "feet": "ft",
        "cm": "cm", "inch": "in", "inches": "in", "in": "in",
        "kg": "kg", "kilogram": "kg", "kilograms": "kg",
        "g": "g", "gram": "g", "grams": "g",
        "lb": "lb", "lbs": "lb", "pound": "lb", "pounds": "lb",
        "c": "c", "celsius": "c", "centigrade": "c",
        "f": "f", "fahrenheit": "f",
        "k": "k", "kelvin": "k",
        "hr": "hr", "hrs": "hr", "hour": "hr", "hours": "hr",
        "min": "min", "mins": "min", "minute": "min", "minutes": "min",
        "sec": "sec", "s": "sec", "second": "sec", "seconds": "sec",
    }
    f_unit = aliases.get(u_from)
    t_unit = aliases.get(u_to)
    if not f_unit or not t_unit:
        return None

    length_m = {"km": 1000.0, "m": 1.0, "mi": 1609.344, "ft": 0.3048, "cm": 0.01, "in": 0.0254}
    weight_g = {"kg": 1000.0, "g": 1.0, "lb": 453.59237}
    time_s = {"hr": 3600.0, "min": 60.0, "sec": 1.0}

    if f_unit in length_m and t_unit in length_m:
        res = (val * length_m[f_unit]) / length_m[t_unit]
        return f"{val:g} {u_from} = **{res:.4g} {u_to}**"
    if f_unit in weight_g and t_unit in weight_g:
        res = (val * weight_g[f_unit]) / weight_g[t_unit]
        return f"{val:g} {u_from} = **{res:.4g} {u_to}**"
    if f_unit in time_s and t_unit in time_s:
        res = (val * time_s[f_unit]) / time_s[t_unit]
        return f"{val:g} {u_from} = **{res:.4g} {u_to}**"

    if f_unit in ("c", "f", "k") and t_unit in ("c", "f", "k"):
        c_val = val if f_unit == "c" else (val - 32.0) * 5.0 / 9.0 if f_unit == "f" else val - 273.15
        out = c_val if t_unit == "c" else c_val * 9.0 / 5.0 + 32.0 if t_unit == "f" else c_val + 273.15
        return f"{val:g}°{f_unit.upper()} = **{out:.2f}°{t_unit.upper()}**"
    return None


def try_time_date_answer(text: str) -> Optional[str]:
    low = text.strip().lower().rstrip("?.!")
    time_patterns = (
        r"^(?:what(?:'s| is)?\s+(?:the\s+)?(?:current\s+)?time(?:\s+now|\s+in\s+india)?)$",
        r"^(?:time\s+now|current\s+time)$",
        r"^(?:what\s+(?:is\s+today(?:'s)?\s+date|date\s+is\s+today|day\s+is\s+(?:it|today)))$",
        r"^(?:today(?:'s)?\s+date|current\s+date)$",
    )
    if any(re.match(p, low) for p in time_patterns):
        ist_tz = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
        now_ist = datetime.datetime.now(ist_tz)
        return (
            f"Current time in India (IST): **{now_ist.strftime('%I:%M %p')}**, "
            f"**{now_ist.strftime('%A, %d %B %Y')}**."
        )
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


def _extract_subject_and_keywords(raw: str) -> tuple[str, list[str]]:
    q = raw.strip().rstrip("?.!")
    low = q.lower()

    # Special well-known natural science / FAQ mappings to canonical Wikipedia topics
    topic_hints = [
        (r"why is (?:the )?sky blue", "Diffuse sky radiation", ["rayleigh", "scattering", "blue", "wavelength", "sunlight"]),
        (r"who invented (?:the )?telephone", "Alexander Graham Bell", ["bell", "telephone", "patent", "invent"]),
        (r"who wrote (?:the )?ramayana", "Valmiki", ["valmiki", "ramayana", "sanskrit", "author"]),
        (r"who wrote (?:the )?mahabharata", "Vyasa", ["vyasa", "mahabharata", "author"]),
        (r"who is (?:the )?(?:current )?prime minister of india", "Narendra Modi", ["narendra modi", "prime minister", "2014"]),
        (r"who is (?:the )?(?:current )?president of india", "Droupadi Murmu", ["droupadi murmu", "president", "2022"]),
    ]
    for pat, canonical, kws in topic_hints:
        if re.search(pat, low):
            return canonical, kws

    # General question prefix stripping
    prefixes = [
        r"^(?:can you\s+)?(?:please\s+)?tell me about\s+",
        r"^(?:how\s+(?:tall|high|long|old|big|large|deep|far|many|much)\s+(?:is|are|was|were)\s+(?:the\s+)?)",
        r"^(?:what|who|where|when|why|which)\s+(?:is|are|was|were|did|does|do)\s+(?:the\s+)?",
        r"^(?:who\s+(?:invented|discovered|wrote|founded|built|created|made)\s+(?:the\s+)?)",
        r"^(?:explain|define|describe|meaning of|about)\s+",
    ]
    subject = q
    for pat in prefixes:
        s2 = re.sub(pat, "", subject, flags=re.IGNORECASE).strip()
        if len(s2) >= 2:
            subject = s2
            break

    # Extract focus keywords from original question for sentence ranking
    stop = {"what", "who", "where", "when", "why", "how", "is", "are", "was", "were", "the", "a", "an", "of", "in", "to", "for", "did", "does", "do", "tell", "me", "about"}
    kws = [w for w in re.findall(r"[a-zA-Z0-9]+", low) if w not in stop and len(w) >= 2]
    if "tall" in low or "high" in low or "height" in low:
        kws.extend(["elevation", "height", "metres", "meters", "feet", "8,848", "tallest"])
    if "capital" in low:
        kws.extend(["capital", "city"])
    if "wrote" in low or "author" in low:
        kws.extend(["written", "author", "poet", "composed"])
    if "invented" in low:
        kws.extend(["invented", "inventor", "created", "developed"])
    return subject, kws


def _pick_best_sentences(text: str, focus_kws: list[str], max_sentences: int = 3, prefer_numbers: bool = False) -> str:
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    if len(sentences) <= max_sentences:
        return text.strip()

    scored: list[tuple[int, int, str]] = []
    for idx, sent in enumerate(sentences):
        low_s = sent.lower()
        hits = sum(1 for kw in focus_kws if kw in low_s)
        num_bonus = 2 if (prefer_numbers and re.search(r"\d", sent)) else 0
        bonus = 1 if idx == 0 else 0
        scored.append((hits * 3 + num_bonus + bonus, -idx, sent))

    scored.sort(reverse=True)
    # Keep chosen sentences in original reading order
    chosen = sorted(scored[:max_sentences], key=lambda x: -x[1])
    return " ".join(c[2] for c in chosen)


async def lookup_open_knowledge(query: str, lang_code: str = "en") -> tuple[Optional[str], list[AssistantSource]]:
    headers = {"User-Agent": "EasyMaps/1.0 (https://easymaps.in; contact@easymaps.in)"}
    subject, focus_kws = _extract_subject_and_keywords(query)
    prefer_numbers = bool(re.search(r"\b(how\s+(?:tall|high|long|old|big|many|much)|when|height|elevation|year)\b", query.lower()))
    sources: list[AssistantSource] = []

    async def _wiki_lookup(wiki_lang: str) -> Optional[tuple[str, str, str]]:
        try:
            async with httpx.AsyncClient(timeout=8.0, headers=headers) as client:
                # Try opensearch first (returns canonical exact/prefix page titles)
                open_resp = await client.get(
                    f"https://{wiki_lang}.wikipedia.org/w/api.php",
                    params={"action": "opensearch", "search": subject, "limit": 3, "format": "json"},
                )
                titles: list[str] = []
                if open_resp.status_code == 200:
                    open_data = open_resp.json()
                    if isinstance(open_data, list) and len(open_data) >= 2:
                        titles.extend(open_data[1])

                if not titles:
                    s_resp = await client.get(
                        f"https://{wiki_lang}.wikipedia.org/w/api.php",
                        params={
                            "action": "query",
                            "list": "search",
                            "srsearch": subject,
                            "format": "json",
                            "srlimit": 3,
                        },
                    )
                    s_resp.raise_for_status()
                    hits = s_resp.json().get("query", {}).get("search", [])
                    titles = [h["title"] for h in hits]

                if not titles:
                    return None

                # Fetch full intro extracts for up to top 2 candidates and pick best match
                best: Optional[tuple[int, str, str, str]] = None
                for title in titles[:2]:
                    ext_resp = await client.get(
                        f"https://{wiki_lang}.wikipedia.org/w/api.php",
                        params={
                            "action": "query",
                            "prop": "extracts",
                            "exintro": "1",
                            "explaintext": "1",
                            "redirects": "1",
                            "titles": title,
                            "format": "json",
                        },
                    )
                    if ext_resp.status_code != 200:
                        continue
                    pages = ext_resp.json().get("query", {}).get("pages", {})
                    for page in pages.values():
                        extract = (page.get("extract") or "").strip()
                        if not extract or "may refer to:" in extract[:120]:
                            continue
                        canonical_title = page.get("title") or title
                        score = sum(1 for kw in focus_kws if kw in extract.lower() or kw in canonical_title.lower())
                        if canonical_title.lower() == subject.lower():
                            score += 5
                        url = f"https://{wiki_lang}.wikipedia.org/wiki/{canonical_title.replace(' ', '_')}"
                        concise = _pick_best_sentences(extract, focus_kws, max_sentences=3, prefer_numbers=prefer_numbers)
                        if best is None or score > best[0]:
                            best = (score, canonical_title, concise, url)

                if best:
                    return (best[1], best[2], best[3])
        except Exception:
            return None
        return None

    async def _ddg_lookup() -> Optional[tuple[str, str, str]]:
        try:
            async with httpx.AsyncClient(timeout=8.0, headers=headers) as client:
                resp = await client.get(
                    "https://api.duckduckgo.com/",
                    params={"q": subject, "format": "json", "no_html": "1", "skip_disambig": "1"},
                )
                resp.raise_for_status()
                data = resp.json()
                answer = (data.get("AbstractText") or data.get("Answer") or "").strip()
                url = (data.get("AbstractURL") or "").strip()
                heading = (data.get("Heading") or subject).strip()
                if answer:
                    return (heading, _pick_best_sentences(answer, focus_kws, max_sentences=3), url)
        except Exception:
            return None
        return None

    wiki_langs = (
        [lang_code]
        if lang_code in ("hi", "mr", "ta", "te", "bn", "gu", "kn", "ml", "pa", "ur", "or", "as", "ne", "sa")
        else []
    )
    if "en" not in wiki_langs:
        wiki_langs.append("en")

    ddg_task = asyncio.create_task(_ddg_lookup())
    wiki_tasks = [asyncio.create_task(_wiki_lookup(wl)) for wl in wiki_langs]
    results = await asyncio.gather(ddg_task, *wiki_tasks, return_exceptions=True)

    ddg_res = results[0] if not isinstance(results[0], Exception) else None
    wiki_res_list = [r for r in results[1:] if r and not isinstance(r, Exception)]

    if wiki_res_list:
        title, extract, url = wiki_res_list[0]
        sources.append(AssistantSource(title=f"Wikipedia — {title}", url=url))
        return (extract, sources)

    if ddg_res:
        heading, text, url = ddg_res
        if url:
            sources.append(AssistantSource(title=f"DuckDuckGo — {heading}", url=url))
        return (text, sources)

    return (None, [])


def _detect_nearby_category(text: str) -> Optional[str]:
    low = text.lower()
    mapping = [
        ("hospital", ("hospital", "clinic", "emergency", "अस्पताल", "रुग्णालय", "மருத்துவமனை")),
        ("railway", ("railway station", "train station", "metro station", "रेलवे स्टेशन")),
        ("bus", ("bus stop", "bus stand", "bus station", "बस स्टॉप")),
        ("airport", ("airport", "हवाई अड्डा", "विमानतळ")),
        ("restaurant", ("restaurant", "dhaba", "eatery", "रेस्तरां")),
        ("atm", ("atm", "cash point", "एटीएम")),
        ("petrol", ("petrol pump", "fuel station", "gas station", "पेट्रोल पंप")),
        ("pharmacy", ("pharmacy", "chemist", "medical store", "दवा की दुकान")),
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

    # 1. Math & Unit Conversions
    math_ans = try_evaluate_math(msg)
    if math_ans:
        return AssistantResponse(reply=math_ans, mode="knowledge_tools", provider="calculator")

    conv_ans = try_unit_conversion(msg)
    if conv_ans:
        return AssistantResponse(reply=conv_ans, mode="knowledge_tools", provider="converter")

    # 2. Real Time & Date
    time_ans = try_time_date_answer(msg)
    if time_ans:
        return AssistantResponse(reply=time_ans, mode="knowledge_tools", provider="clock")

    # 3. Greetings
    if re.fullmatch(r"(hi|hello|hey|namaste|namaskar|salam|vanakkam|hola)[!.\s]*", low):
        return AssistantResponse(
            reply=(
                "Namaste! I am your EasyMaps Assistant. Ask me anything—your current location, routes by car/walk/bus/train, "
                "nearby hospitals/stations/ATMs, live weather, unit conversions, math, or general knowledge!"
            ),
            mode="knowledge_tools",
            provider="easymaps",
        )

    # 4. "Where am I?" / Current GPS reverse geocode
    if re.search(r"\b(where am i|my (?:current )?location|which city am i in|my address)\b", low):
        if req.user_lat is not None and req.user_lng is not None:
            try:
                place = await provider.reverse_geocode(req.user_lat, req.user_lng)
                return AssistantResponse(
                    reply=f"You are currently near **{place.display_name}** (`{req.user_lat:.5f}, {req.user_lng:.5f}`).",
                    mode="knowledge_tools",
                    provider=provider.name,
                )
            except GeospatialProviderError:
                return AssistantResponse(
                    reply=f"Your GPS coordinates are `{req.user_lat:.5f}, {req.user_lng:.5f}`.",
                    mode="knowledge_tools",
                    provider="gps",
                )
        return AssistantResponse(
            reply="GPS location is not available right now. Allow location permission on the Navigate screen to see where you are.",
            mode="knowledge_tools",
            provider="easymaps",
        )

    # 5. Weather queries
    if any(w in low for w in ("weather", "temperature", "forecast", "climate")):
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

    # 6. Route / distance queries (require explicit navigation intent)
    route_between = re.search(
        r"(?:distance|route|directions|how far|bus|train|drive|walk)\s+(?:from\s+)?(.+?)\s+to\s+(.+?)(?:\?|$)",
        msg,
        re.IGNORECASE,
    )
    if route_between:
        part_a = route_between.group(1).strip()
        part_b = route_between.group(2).strip().rstrip("?.!")
        mode = "train" if "train" in low else "bus" if "bus" in low else "walking" if "walk" in low else "driving"
        try:
            dest_hits = await provider.search_places(part_b, req.user_lat, req.user_lng, limit=1)
            if dest_hits:
                dest = dest_hits[0]
                o_lat, o_lng, o_name = req.user_lat, req.user_lng, "Your Location"
                if len(part_a) >= 2 and not re.search(r"\b(me|here|current|how|is|from)\b", part_a, re.I):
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

    # 7. Nearby essentials queries (must explicitly ask for nearby/nearest/closest/find near)
    nearby_cat = _detect_nearby_category(msg)
    if nearby_cat and re.search(r"\b(near|nearest|nearby|closest|around)\b", low):
        ref_lat = req.destination_lat if req.destination_lat is not None else req.user_lat
        ref_lng = req.destination_lng if req.destination_lng is not None else req.user_lng
        ref_name = req.destination_name or "your location"

        near_match = re.search(r"(?:near|around)\s+([a-zA-Z0-9\s,]+?)(?:\?|$)", msg, re.IGNORECASE)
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

    # 8. General knowledge via Wikipedia opensearch + sentence extraction + DuckDuckGo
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
            "I couldn't find a direct factual match for that question. "
            "Try asking with specific topic keywords (e.g., 'Who is...', 'Distance from A to B', 'Weather in Pune', "
            "'Nearest hospital', 'Where am I?', '10 km to miles'), or add GEMINI_API_KEY / OPENAI_API_KEY / AI_GATEWAY_API_KEY in Vercel for full conversational AI."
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
    context_lines = [
        f"User preferred language code: {req.language_code}. Always reply in that language when possible.",
        "You are EasyMaps AI Assistant: helpful, concise, accurate, and able to answer ANY general knowledge, travel, math, or navigation question.",
    ]
    if req.user_lat is not None and req.user_lng is not None:
        context_lines.append(f"User GPS coordinates: {req.user_lat:.5f}, {req.user_lng:.5f}.")
    if req.destination_name:
        context_lines.append(f"Selected destination: {req.destination_name} ({req.destination_lat}, {req.destination_lng}).")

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
