import asyncio
import logging
import math
import time
from typing import Optional
import httpx

from app.config import get_settings
from app.schemas import PlaceResult, RouteOption, RouteStep

logger = logging.getLogger("easymaps.geospatial")

OVERPASS_MIRRORS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]

NOMINATIM_CATEGORY_QUERIES = {
    "hospital": ["hospital", "clinic"],
    "railway": ["railway station", "station"],
    "bus": ["bus stand", "bus stop"],
    "airport": ["airport"],
    "restaurant": ["restaurant", "hotel"],
    "atm": ["atm", "bank"],
    "petrol": ["petrol pump", "fuel"],
    "pharmacy": ["pharmacy", "medical"],
}

_nearby_cache: dict[tuple, tuple[float, list[PlaceResult]]] = {}
_CACHE_TTL_SECONDS = 300.0


class GeospatialProviderError(Exception):
    def __init__(self, message: str, status_code: int = 503):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def haversine_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6_371_000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


OVERPASS_CATEGORY_TAGS = {
    "hospital": ['["amenity"="hospital"]', '["healthcare"="hospital"]'],
    "railway": ['["railway"="station"]'],
    "bus": ['["highway"="bus_stop"]', '["amenity"="bus_station"]'],
    "airport": ['["aeroway"="aerodrome"]'],
    "restaurant": ['["amenity"="restaurant"]'],
    "atm": ['["amenity"="atm"]'],
    "petrol": ['["amenity"="fuel"]'],
    "pharmacy": ['["amenity"="pharmacy"]'],
}


def format_osrm_instruction(step: dict) -> str:
    maneuver = step.get("maneuver", {})
    m_type = maneuver.get("type", "continue")
    modifier = maneuver.get("modifier", "")
    name = step.get("name") or ""
    road_part = f" onto {name}" if name else ""

    if m_type == "depart":
        return f"Start{f' on {name}' if name else ''}"
    if m_type == "arrive":
        return "You have arrived at your destination"
    if m_type == "roundabout":
        exit_num = maneuver.get("exit")
        exit_str = f"take exit {exit_num}" if exit_num else "enter roundabout"
        return f"At the roundabout, {exit_str}{road_part}"
    if m_type in ("turn", "end of road", "fork", "merge", "on ramp", "off ramp"):
        mod = modifier.replace("_", " ") if modifier else "ahead"
        return f"Turn {mod}{road_part}".strip()
    if modifier:
        return f"Continue {modifier.replace('_', ' ')}{road_part}".strip()
    return f"Continue straight{road_part}".strip()


class OsmGeospatialProvider:
    name = "osm"

    def __init__(self):
        self.settings = get_settings()
        self.headers = {
            "User-Agent": self.settings.OSM_USER_AGENT,
            "Accept": "application/json",
        }

    async def search_places(
        self,
        query: str,
        lat: Optional[float] = None,
        lng: Optional[float] = None,
        limit: int = 8,
    ) -> list[PlaceResult]:
        params = {
            "q": query,
            "format": "jsonv2",
            "addressdetails": 1,
            "countrycodes": "in",
            "limit": limit,
        }
        if lat is not None and lng is not None:
            delta = 0.5
            params["viewbox"] = f"{lng - delta},{lat + delta},{lng + delta},{lat - delta}"
            params["bounded"] = 0

        try:
            async with httpx.AsyncClient(timeout=12.0, headers=self.headers) as client:
                resp = await client.get("https://nominatim.openstreetmap.org/search", params=params)
                resp.raise_for_status()
                items = resp.json()
        except httpx.HTTPError as exc:
            raise GeospatialProviderError(f"Place search provider unreachable: {exc}") from exc

        results: list[PlaceResult] = []
        for item in items:
            p_lat = float(item["lat"])
            p_lng = float(item["lon"])
            dist = haversine_meters(lat, lng, p_lat, p_lng) if (lat is not None and lng is not None) else None
            display = item.get("display_name", query)
            short_name = item.get("name") or display.split(",")[0].strip()
            results.append(
                PlaceResult(
                    place_id=f"osm:{item.get('osm_type', 'n')}:{item.get('osm_id', '')}",
                    name=short_name,
                    display_name=display,
                    category=item.get("type") or item.get("category") or "place",
                    latitude=p_lat,
                    longitude=p_lng,
                    distance_meters=round(dist, 1) if dist is not None else None,
                    provider=self.name,
                )
            )
        return results

    async def reverse_geocode(self, lat: float, lng: float) -> PlaceResult:
        params = {"lat": lat, "lon": lng, "format": "jsonv2"}
        try:
            async with httpx.AsyncClient(timeout=10.0, headers=self.headers) as client:
                resp = await client.get("https://nominatim.openstreetmap.org/reverse", params=params)
                resp.raise_for_status()
                item = resp.json()
        except httpx.HTTPError as exc:
            raise GeospatialProviderError(f"Reverse geocoder unreachable: {exc}") from exc

        display = item.get("display_name") or f"{lat:.5f}, {lng:.5f}"
        short_name = item.get("name") or display.split(",")[0].strip()
        return PlaceResult(
            place_id=f"osm:{item.get('osm_type', 'n')}:{item.get('osm_id', '')}",
            name=short_name,
            display_name=display,
            category=item.get("type") or "location",
            latitude=lat,
            longitude=lng,
            distance_meters=0.0,
            provider=self.name,
        )

    async def nearby_places(
        self,
        lat: float,
        lng: float,
        category: str,
        radius_m: int = 5000,
        limit: int = 12,
    ) -> list[PlaceResult]:
        tags = OVERPASS_CATEGORY_TAGS.get(category)
        if not tags:
            raise GeospatialProviderError(f"Unsupported nearby category: {category}", status_code=400)

        effective_radius = max(radius_m, 65000) if category == "airport" else radius_m
        cache_key = (round(lat, 3), round(lng, 3), category, effective_radius, limit)
        now = time.monotonic()
        cached = _nearby_cache.get(cache_key)
        if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
            return cached[1]

        filters = "\n".join(
            f'  nwr{tag}(around:{effective_radius},{lat},{lng});' for tag in tags
        )
        overpass_query = f"[out:json][timeout:4];(\n{filters}\n);out center {limit * 2};"

        async def _query_overpass() -> Optional[dict]:
            async with httpx.AsyncClient(timeout=4.0, headers=self.headers) as client:
                try:
                    resp = await client.post(OVERPASS_MIRRORS[0], data={"data": overpass_query})
                    resp.raise_for_status()
                    payload = resp.json()
                    if isinstance(payload, dict) and "elements" in payload:
                        return payload
                except (httpx.HTTPError, ValueError) as exc:
                    logger.warning("Overpass primary failed: %s", exc)
            return None

        overpass_task = asyncio.create_task(_query_overpass())
        nominatim_task = asyncio.create_task(
            self._nominatim_nearby_fallback(lat, lng, category, effective_radius, limit, None)
        )

        data, nominatim_results = await asyncio.gather(overpass_task, nominatim_task, return_exceptions=True)

        results: list[PlaceResult] = []
        if isinstance(data, dict):
            for elem in data.get("elements", []):
                tags_dict = elem.get("tags", {})
                p_lat = elem.get("lat") or elem.get("center", {}).get("lat")
                p_lng = elem.get("lon") or elem.get("center", {}).get("lon")
                if p_lat is None or p_lng is None:
                    continue
                name = tags_dict.get("name") or tags_dict.get("operator") or category.title()
                addr_parts = [
                    tags_dict.get("addr:street"),
                    tags_dict.get("addr:suburb"),
                    tags_dict.get("addr:city"),
                ]
                address = ", ".join([p for p in addr_parts if p]) or f"{float(p_lat):.4f}, {float(p_lng):.4f}"
                dist = haversine_meters(lat, lng, float(p_lat), float(p_lng))
                results.append(
                    PlaceResult(
                        place_id=f"osm:{elem.get('type', 'n')}:{elem.get('id', '')}",
                        name=name,
                        display_name=f"{name} — {address}",
                        category=category,
                        latitude=float(p_lat),
                        longitude=float(p_lng),
                        distance_meters=round(dist, 1),
                        provider=self.name,
                    )
                )

        if len(results) == 0:
            if isinstance(nominatim_results, list):
                results = nominatim_results
            elif isinstance(nominatim_results, Exception):
                raise GeospatialProviderError(
                    "Nearby places service is temporarily busy. Please try again in a few seconds."
                ) from nominatim_results

        results.sort(key=lambda r: r.distance_meters or 0.0)
        final = results[:limit]
        if final:
            _nearby_cache[cache_key] = (now, final)
        return final

    async def _nominatim_nearby_fallback(
        self,
        lat: float,
        lng: float,
        category: str,
        radius_m: int,
        limit: int,
        last_exc: Optional[Exception],
    ) -> list[PlaceResult]:
        terms = NOMINATIM_CATEGORY_QUERIES.get(category, [category])
        max_km = 200_000.0 if category == "airport" else 80_000.0

        async def _query_nom(client: httpx.AsyncClient, q: str, r_m: int, bounded: bool) -> list[dict]:
            deg_lat = max(0.05, r_m / 111_000.0)
            deg_lng = max(0.05, r_m / (111_000.0 * max(0.2, math.cos(math.radians(lat)))))
            params = {
                "q": q,
                "format": "jsonv2",
                "addressdetails": 1,
                "countrycodes": "in",
                "viewbox": f"{lng - deg_lng},{lat + deg_lat},{lng + deg_lng},{lat - deg_lat}",
                "bounded": 1 if bounded else 0,
                "limit": limit,
            }
            resp = await client.get("https://nominatim.openstreetmap.org/search", params=params)
            resp.raise_for_status()
            return resp.json()

        collected: list[dict] = []
        seen_ids: set[str] = set()

        try:
            async with httpx.AsyncClient(timeout=9.0, headers=self.headers) as client:
                # Step 1: Primary term in requested radius
                first_items = await _query_nom(client, terms[0], radius_m, category != "airport")
                for it in first_items:
                    pid = f"{it.get('osm_type','')}:{it.get('osm_id','')}"
                    if pid not in seen_ids:
                        seen_ids.add(pid)
                        collected.append(it)

                # Step 2: If sparse (< 4), try wider 25km radius and/or Indian synonym
                if len(collected) < 4:
                    wider_r = max(radius_m, 25000)
                    alt_term = terms[1] if len(terms) > 1 else terms[0]
                    alt_items = await _query_nom(client, alt_term, wider_r, True)
                    for it in alt_items:
                        pid = f"{it.get('osm_type','')}:{it.get('osm_id','')}"
                        if pid not in seen_ids:
                            seen_ids.add(pid)
                            collected.append(it)

                # Step 3: If still empty (e.g., remote town/highway), run biased unbounded search
                if len(collected) == 0:
                    unbounded_items = await _query_nom(client, terms[0], max(radius_m, 35000), False)
                    for it in unbounded_items:
                        pid = f"{it.get('osm_type','')}:{it.get('osm_id','')}"
                        if pid not in seen_ids:
                            seen_ids.add(pid)
                            collected.append(it)
        except (httpx.HTTPError, ValueError) as exc:
            logger.error("Both Overpass (%s) and Nominatim fallback (%s) failed", last_exc, exc)
            raise GeospatialProviderError(
                "Nearby places service is temporarily busy. Please try again in a few seconds."
            ) from exc

        results: list[PlaceResult] = []
        for item in collected:
            p_lat = float(item["lat"])
            p_lng = float(item["lon"])
            dist = haversine_meters(lat, lng, p_lat, p_lng)
            if dist > max_km:
                continue
            display = item.get("display_name", terms[0])
            short_name = item.get("name") or display.split(",")[0].strip()
            results.append(
                PlaceResult(
                    place_id=f"osm:{item.get('osm_type', 'n')}:{item.get('osm_id', '')}",
                    name=short_name,
                    display_name=display,
                    category=category,
                    latitude=p_lat,
                    longitude=p_lng,
                    distance_meters=round(dist, 1),
                    provider=self.name,
                )
            )
        return results

    async def calculate_routes(
        self,
        origin_lat: float,
        origin_lng: float,
        destination_lat: float,
        destination_lng: float,
        travel_mode: str = "driving",
        alternatives: bool = True,
    ) -> list[RouteOption]:
        if travel_mode == "train":
            return await self._calculate_train_routes(
                origin_lat, origin_lng, destination_lat, destination_lng
            )

        profile_map = {
            "driving": "driving",
            "bus": "driving",
            "walking": "foot",
            "cycling": "bicycle",
        }
        profile = profile_map.get(travel_mode, "driving")
        coords = f"{origin_lng},{origin_lat};{destination_lng},{destination_lat}"
        url = f"https://router.project-osrm.org/route/v1/{profile}/{coords}"
        params = {
            "overview": "full",
            "geometries": "geojson",
            "steps": "true",
            "alternatives": "true" if alternatives else "false",
        }

        try:
            async with httpx.AsyncClient(timeout=15.0, headers=self.headers) as client:
                resp = await client.get(url, params=params)
                resp.raise_for_status()
                payload = resp.json()
        except httpx.HTTPError as exc:
            raise GeospatialProviderError(f"Routing service unreachable: {exc}") from exc

        if payload.get("code") != "Ok" or not payload.get("routes"):
            raise GeospatialProviderError(
                payload.get("message") or "No route could be calculated between these points.",
                status_code=422,
            )

        options: list[RouteOption] = []
        for idx, route in enumerate(payload["routes"]):
            geom_coords = [(float(c[0]), float(c[1])) for c in route["geometry"]["coordinates"]]
            steps: list[RouteStep] = []
            summary_names: list[str] = []
            for leg in route.get("legs", []):
                if leg.get("summary"):
                    summary_names.append(leg["summary"])
                for step in leg.get("steps", []):
                    maneuver = step.get("maneuver", {})
                    loc = maneuver.get("location", [origin_lng, origin_lat])
                    steps.append(
                        RouteStep(
                            instruction=format_osrm_instruction(step),
                            distance_meters=float(step.get("distance", 0.0)),
                            duration_seconds=float(step.get("duration", 0.0)),
                            maneuver_type=maneuver.get("type", "continue"),
                            maneuver_modifier=maneuver.get("modifier"),
                            location=(float(loc[0]), float(loc[1])),
                            street_name=step.get("name") or "",
                        )
                    )
            dist_m = float(route.get("distance", 0.0))
            dur_s = float(route.get("duration", 0.0))
            base_summary = ", ".join(summary_names) or f"Route {idx + 1}"
            if travel_mode == "bus":
                # Account for urban/intercity bus stops and boarding dwell time over road route
                dur_s = round(dur_s * 1.35 + 180.0, 1)
                base_summary = f"Bus route via {base_summary}"
            options.append(
                RouteOption(
                    index=idx,
                    summary=base_summary,
                    distance_meters=dist_m,
                    duration_seconds=dur_s,
                    geometry=geom_coords,
                    steps=steps,
                )
            )
        return options

    async def _calculate_train_routes(
        self,
        origin_lat: float,
        origin_lng: float,
        destination_lat: float,
        destination_lng: float,
    ) -> list[RouteOption]:
        origin_stations, dest_stations = await asyncio.gather(
            self.nearby_places(origin_lat, origin_lng, "railway", radius_m=20000, limit=3),
            self.nearby_places(destination_lat, destination_lng, "railway", radius_m=20000, limit=3),
            return_exceptions=True,
        )

        o_list = origin_stations if isinstance(origin_stations, list) else []
        d_list = dest_stations if isinstance(dest_stations, list) else []

        if o_list and d_list and o_list[0].place_id != d_list[0].place_id:
            o_st = o_list[0]
            d_st = d_list[0]
            leg1_dist = haversine_meters(origin_lat, origin_lng, o_st.latitude, o_st.longitude) * 1.2
            rail_dist = haversine_meters(o_st.latitude, o_st.longitude, d_st.latitude, d_st.longitude) * 1.12
            leg3_dist = haversine_meters(d_st.latitude, d_st.longitude, destination_lat, destination_lng) * 1.2
            total_dist = round(leg1_dist + rail_dist + leg3_dist, 1)

            leg1_dur = max(60.0, leg1_dist / 6.5)
            rail_dur = max(180.0, rail_dist / 12.5 + 300.0)
            leg3_dur = max(60.0, leg3_dist / 6.5)
            total_dur = round(leg1_dur + rail_dur + leg3_dur, 1)

            return [
                RouteOption(
                    index=0,
                    summary=f"{o_st.name} → {d_st.name}",
                    distance_meters=total_dist,
                    duration_seconds=total_dur,
                    geometry=[
                        (origin_lng, origin_lat),
                        (o_st.longitude, o_st.latitude),
                        (d_st.longitude, d_st.latitude),
                        (destination_lng, destination_lat),
                    ],
                    steps=[
                        RouteStep(
                            instruction=f"Head to {o_st.name}",
                            distance_meters=round(leg1_dist, 1),
                            duration_seconds=round(leg1_dur, 1),
                            maneuver_type="depart",
                            location=(origin_lng, origin_lat),
                            street_name=o_st.name,
                        ),
                        RouteStep(
                            instruction=f"Take train from {o_st.name} to {d_st.name}",
                            distance_meters=round(rail_dist, 1),
                            duration_seconds=round(rail_dur, 1),
                            maneuver_type="continue",
                            location=(o_st.longitude, o_st.latitude),
                            street_name=f"{o_st.name} - {d_st.name}",
                        ),
                        RouteStep(
                            instruction=f"Arrive at {d_st.name} and continue to destination",
                            distance_meters=round(leg3_dist, 1),
                            duration_seconds=round(leg3_dur, 1),
                            maneuver_type="arrive",
                            location=(d_st.longitude, d_st.latitude),
                            street_name=d_st.name,
                        ),
                    ],
                )
            ]

        # Fallback if same station or sparse rural area: use OSRM corridor with rail speed estimate
        road_routes = await self.calculate_routes(
            origin_lat, origin_lng, destination_lat, destination_lng, travel_mode="driving", alternatives=False
        )
        first = road_routes[0]
        return [
            RouteOption(
                index=0,
                summary=f"Rail corridor ({first.summary})",
                distance_meters=first.distance_meters,
                duration_seconds=round(first.distance_meters / 12.5 + 300.0, 1),
                geometry=first.geometry,
                steps=first.steps,
            )
        ]


class GoogleGeospatialProvider:
    name = "google"

    def __init__(self, api_key: str):
        self.api_key = api_key

    async def search_places(
        self,
        query: str,
        lat: Optional[float] = None,
        lng: Optional[float] = None,
        limit: int = 8,
    ) -> list[PlaceResult]:
        body: dict = {"textQuery": query, "regionCode": "IN", "maxResultCount": limit}
        if lat is not None and lng is not None:
            body["locationBias"] = {
                "circle": {"center": {"latitude": lat, "longitude": lng}, "radius": 25000.0}
            }
        headers = {
            "X-Goog-Api-Key": self.api_key,
            "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.primaryType",
        }
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post("https://places.googleapis.com/v1/places:searchText", json=body, headers=headers)
                resp.raise_for_status()
                data = resp.json()
        except httpx.HTTPError as exc:
            raise GeospatialProviderError(f"Google Places API error: {exc}") from exc

        results: list[PlaceResult] = []
        for p in data.get("places", []):
            loc = p.get("location", {})
            p_lat = float(loc.get("latitude", 0.0))
            p_lng = float(loc.get("longitude", 0.0))
            dist = haversine_meters(lat, lng, p_lat, p_lng) if (lat is not None and lng is not None) else None
            results.append(
                PlaceResult(
                    place_id=p.get("id", ""),
                    name=p.get("displayName", {}).get("text", query),
                    display_name=p.get("formattedAddress", ""),
                    category=p.get("primaryType", "place"),
                    latitude=p_lat,
                    longitude=p_lng,
                    distance_meters=round(dist, 1) if dist is not None else None,
                    provider=self.name,
                )
            )
        return results

    async def reverse_geocode(self, lat: float, lng: float) -> PlaceResult:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(
                    "https://maps.googleapis.com/maps/api/geocode/json",
                    params={"latlng": f"{lat},{lng}", "key": self.api_key},
                )
                resp.raise_for_status()
                data = resp.json()
        except httpx.HTTPError as exc:
            raise GeospatialProviderError(f"Google Geocoding API error: {exc}") from exc

        items = data.get("results", [])
        if not items:
            return PlaceResult(
                place_id=f"google:{lat},{lng}",
                name=f"{lat:.5f}, {lng:.5f}",
                display_name=f"{lat:.5f}, {lng:.5f}",
                latitude=lat,
                longitude=lng,
                distance_meters=0.0,
                provider=self.name,
            )
        first = items[0]
        return PlaceResult(
            place_id=first.get("place_id", ""),
            name=first.get("formatted_address", "").split(",")[0],
            display_name=first.get("formatted_address", ""),
            latitude=lat,
            longitude=lng,
            distance_meters=0.0,
            provider=self.name,
        )

    async def nearby_places(
        self,
        lat: float,
        lng: float,
        category: str,
        radius_m: int = 5000,
        limit: int = 12,
    ) -> list[PlaceResult]:
        type_map = {
            "hospital": "hospital",
            "railway": "train_station",
            "bus": "bus_station",
            "airport": "airport",
            "restaurant": "restaurant",
            "atm": "atm",
            "petrol": "gas_station",
            "pharmacy": "pharmacy",
        }
        g_type = type_map.get(category)
        if not g_type:
            raise GeospatialProviderError(f"Unsupported category: {category}", status_code=400)
        body = {
            "includedTypes": [g_type],
            "maxResultCount": limit,
            "locationRestriction": {
                "circle": {"center": {"latitude": lat, "longitude": lng}, "radius": float(radius_m)}
            },
        }
        headers = {
            "X-Goog-Api-Key": self.api_key,
            "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location",
        }
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post("https://places.googleapis.com/v1/places:searchNearby", json=body, headers=headers)
                resp.raise_for_status()
                data = resp.json()
        except httpx.HTTPError as exc:
            raise GeospatialProviderError(f"Google Nearby Places API error: {exc}") from exc

        results: list[PlaceResult] = []
        for p in data.get("places", []):
            loc = p.get("location", {})
            p_lat = float(loc.get("latitude", 0.0))
            p_lng = float(loc.get("longitude", 0.0))
            results.append(
                PlaceResult(
                    place_id=p.get("id", ""),
                    name=p.get("displayName", {}).get("text", category),
                    display_name=p.get("formattedAddress", ""),
                    category=category,
                    latitude=p_lat,
                    longitude=p_lng,
                    distance_meters=round(haversine_meters(lat, lng, p_lat, p_lng), 1),
                    provider=self.name,
                )
            )
        results.sort(key=lambda r: r.distance_meters or 0.0)
        return results

    async def calculate_routes(
        self,
        origin_lat: float,
        origin_lng: float,
        destination_lat: float,
        destination_lng: float,
        travel_mode: str = "driving",
        alternatives: bool = True,
    ) -> list[RouteOption]:
        mode_map = {
            "driving": "DRIVE",
            "walking": "WALK",
            "bus": "TRANSIT",
            "train": "TRANSIT",
            "cycling": "BICYCLE",
        }
        g_mode = mode_map.get(travel_mode, "DRIVE")
        body = {
            "origin": {"location": {"latLng": {"latitude": origin_lat, "longitude": origin_lng}}},
            "destination": {"location": {"latLng": {"latitude": destination_lat, "longitude": destination_lng}}},
            "travelMode": g_mode,
            "computeAlternativeRoutes": alternatives if g_mode != "TRANSIT" else False,
            "polylineEncoding": "GEO_JSON_LINESTRING",
        }
        if travel_mode == "bus":
            body["transitPreferences"] = {"allowedTravelModes": ["BUS"]}
        elif travel_mode == "train":
            body["transitPreferences"] = {"allowedTravelModes": ["TRAIN", "RAIL", "SUBWAY"]}
        headers = {
            "X-Goog-Api-Key": self.api_key,
            "X-Goog-FieldMask": "routes.duration,routes.distanceMeters,routes.polyline.geoJsonLinestring,routes.legs.steps,routes.description",
        }
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post("https://routes.googleapis.com/directions/v2:computeRoutes", json=body, headers=headers)
                resp.raise_for_status()
                data = resp.json()
        except httpx.HTTPError as exc:
            raise GeospatialProviderError(f"Google Routes API error: {exc}") from exc

        routes_data = data.get("routes", [])
        if not routes_data:
            raise GeospatialProviderError("No route returned by Google Routes API.", status_code=422)

        options: list[RouteOption] = []
        for idx, route in enumerate(routes_data):
            coords = route.get("polyline", {}).get("geoJsonLinestring", {}).get("coordinates", [])
            geom = [(float(c[0]), float(c[1])) for c in coords]
            dur_str = str(route.get("duration", "0s")).rstrip("s")
            dur_sec = float(dur_str) if dur_str else 0.0
            steps: list[RouteStep] = []
            for leg in route.get("legs", []):
                for st in leg.get("steps", []):
                    nav = st.get("navigationInstruction", {})
                    start_loc = st.get("startLocation", {}).get("latLng", {})
                    st_dur = str(st.get("staticDuration", "0s")).rstrip("s")
                    steps.append(
                        RouteStep(
                            instruction=nav.get("instructions") or "Continue",
                            distance_meters=float(st.get("distanceMeters", 0.0)),
                            duration_seconds=float(st_dur) if st_dur else 0.0,
                            maneuver_type=nav.get("maneuver", "TURN").lower(),
                            location=(float(start_loc.get("longitude", origin_lng)), float(start_loc.get("latitude", origin_lat))),
                        )
                    )
            options.append(
                RouteOption(
                    index=idx,
                    summary=route.get("description") or f"Route {idx + 1}",
                    distance_meters=float(route.get("distanceMeters", 0.0)),
                    duration_seconds=dur_sec,
                    geometry=geom,
                    steps=steps,
                )
            )
        return options


def get_geospatial_provider():
    settings = get_settings()
    if settings.MAPS_PROVIDER == "google" and settings.GOOGLE_MAPS_API_KEY:
        return GoogleGeospatialProvider(settings.GOOGLE_MAPS_API_KEY)
    return OsmGeospatialProvider()
