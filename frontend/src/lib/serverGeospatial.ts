import { PlaceResult, RouteOption, RouteStep, TravelMode } from "./types";

const USER_AGENT =
  process.env.OSM_USER_AGENT || "EasyMaps/1.0 (https://easymaps.in; contact@easymaps.in)";

const OVERPASS_TAGS: Record<string, string[]> = {
  hospital: ['["amenity"="hospital"]', '["healthcare"="hospital"]'],
  railway: ['["railway"="station"]'],
  bus: ['["highway"="bus_stop"]', '["amenity"="bus_station"]'],
  airport: ['["aeroway"="aerodrome"]'],
  restaurant: ['["amenity"="restaurant"]'],
  atm: ['["amenity"="atm"]'],
  petrol: ['["amenity"="fuel"]'],
  pharmacy: ['["amenity"="pharmacy"]'],
};

const NOMINATIM_CATEGORY_TERMS: Record<string, string> = {
  hospital: "hospital",
  railway: "railway station",
  bus: "bus stop",
  airport: "airport",
  restaurant: "restaurant",
  atm: "atm",
  petrol: "fuel",
  pharmacy: "pharmacy",
};

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const r = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatOsrmInstruction(step: {
  name?: string;
  maneuver?: { type?: string; modifier?: string; exit?: number };
}): string {
  const m = step.maneuver || {};
  const type = m.type || "continue";
  const mod = (m.modifier || "").replaceAll("_", " ");
  const name = step.name || "";
  const onto = name ? ` onto ${name}` : "";

  if (type === "depart") return name ? `Start on ${name}` : "Start";
  if (type === "arrive") return "You have arrived at your destination";
  if (type === "roundabout" || type === "rotary") {
    const exitStr = m.exit ? `take exit ${m.exit}` : "enter roundabout";
    return `At the roundabout, ${exitStr}${onto}`;
  }
  if (["turn", "end of road", "fork", "merge", "on ramp", "off ramp"].includes(type)) {
    return `Turn ${mod || "ahead"}${onto}`.trim();
  }
  if (mod) return `Continue ${mod}${onto}`.trim();
  return `Continue straight${onto}`.trim();
}

export async function searchOsmPlaces(
  query: string,
  lat?: number,
  lng?: number,
  limit = 8
): Promise<PlaceResult[]> {
  const params = new URLSearchParams({
    q: query,
    format: "jsonv2",
    addressdetails: "1",
    countrycodes: "in",
    limit: String(limit),
  });
  if (lat !== undefined && lng !== undefined) {
    const delta = 0.5;
    params.set("viewbox", `${lng - delta},${lat + delta},${lng + delta},${lat - delta}`);
    params.set("bounded", "0");
  }

  const resp = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    cache: "no-store",
  });
  if (!resp.ok) {
    throw new Error(`Nominatim search error (${resp.status})`);
  }
  const items = (await resp.json()) as Array<{
    osm_type?: string;
    osm_id?: number | string;
    lat: string;
    lon: string;
    name?: string;
    display_name?: string;
    type?: string;
    category?: string;
  }>;

  return items.map((item) => {
    const pLat = Number(item.lat);
    const pLng = Number(item.lon);
    const dist =
      lat !== undefined && lng !== undefined ? haversineMeters(lat, lng, pLat, pLng) : null;
    const display = item.display_name || query;
    const shortName = item.name || display.split(",")[0].trim();
    return {
      place_id: `osm:${item.osm_type || "n"}:${item.osm_id || ""}`,
      name: shortName,
      display_name: display,
      category: item.type || item.category || "place",
      latitude: pLat,
      longitude: pLng,
      distance_meters: dist !== null ? Math.round(dist * 10) / 10 : null,
      provider: "osm",
    };
  });
}

export async function reverseOsmGeocode(lat: number, lng: number): Promise<PlaceResult> {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lng),
    format: "jsonv2",
  });
  const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    cache: "no-store",
  });
  if (!resp.ok) {
    throw new Error(`Reverse geocoder error (${resp.status})`);
  }
  const item = (await resp.json()) as {
    osm_type?: string;
    osm_id?: number | string;
    name?: string;
    display_name?: string;
    type?: string;
  };
  const display = item.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  return {
    place_id: `osm:${item.osm_type || "n"}:${item.osm_id || ""}`,
    name: item.name || display.split(",")[0].trim(),
    display_name: display,
    category: item.type || "location",
    latitude: lat,
    longitude: lng,
    distance_meters: 0,
    provider: "osm",
  };
}

export async function nearbyOsmPlaces(
  lat: number,
  lng: number,
  category: string,
  radiusM = 5000,
  limit = 12
): Promise<PlaceResult[]> {
  const tags = OVERPASS_TAGS[category];
  if (!tags) {
    throw new Error(`Unsupported nearby category: ${category}`);
  }
  const effectiveRadius = category === "airport" ? Math.max(radiusM, 65000) : radiusM;

  const filters = tags.map((t) => `  nwr${t}(around:${effectiveRadius},${lat},${lng});`).join("\n");
  const overpassQuery = `[out:json][timeout:4];(\n${filters}\n);out center ${limit * 2};`;

  const overpassPromise = (async (): Promise<PlaceResult[] | null> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    try {
      const resp = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        headers: {
          "User-Agent": USER_AGENT,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ data: overpassQuery }),
        signal: ctrl.signal,
        cache: "no-store",
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as {
        elements?: Array<{
          type?: string;
          id?: number | string;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };
      const out: PlaceResult[] = [];
      for (const el of data.elements || []) {
        const pLat = el.lat ?? el.center?.lat;
        const pLng = el.lon ?? el.center?.lon;
        if (pLat === undefined || pLng === undefined) continue;
        const t = el.tags || {};
        const name = t.name || t.operator || category;
        const addr =
          [t["addr:street"], t["addr:suburb"], t["addr:city"]].filter(Boolean).join(", ") ||
          `${pLat.toFixed(4)}, ${pLng.toFixed(4)}`;
        out.push({
          place_id: `osm:${el.type || "n"}:${el.id || ""}`,
          name,
          display_name: `${name} — ${addr}`,
          category,
          latitude: pLat,
          longitude: pLng,
          distance_meters: Math.round(haversineMeters(lat, lng, pLat, pLng) * 10) / 10,
          provider: "osm",
        });
      }
      return out;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  })();

  const nominatimPromise = (async (): Promise<PlaceResult[]> => {
    const term = NOMINATIM_CATEGORY_TERMS[category] || category;
    const degLat = Math.max(0.05, effectiveRadius / 111_000);
    const degLng = Math.max(
      0.05,
      effectiveRadius / (111_000 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)))
    );
    const params = new URLSearchParams({
      q: term,
      format: "jsonv2",
      addressdetails: "1",
      countrycodes: "in",
      viewbox: `${lng - degLng},${lat + degLat},${lng + degLng},${lat - degLat}`,
      bounded: category === "airport" ? "0" : "1",
      limit: String(limit),
    });
    const resp = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      cache: "no-store",
    });
    if (!resp.ok) return [];
    let items = (await resp.json()) as Array<{
      osm_type?: string;
      osm_id?: number | string;
      lat: string;
      lon: string;
      name?: string;
      display_name?: string;
    }>;
    if (items.length === 0 && category === "atm") {
      params.set("q", "bank");
      const resp2 = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        cache: "no-store",
      });
      if (resp2.ok) {
        items = await resp2.json();
      }
    }
    return items.map((item) => {
      const pLat = Number(item.lat);
      const pLng = Number(item.lon);
      const display = item.display_name || term;
      return {
        place_id: `osm:${item.osm_type || "n"}:${item.osm_id || ""}`,
        name: item.name || display.split(",")[0].trim(),
        display_name: display,
        category,
        latitude: pLat,
        longitude: pLng,
        distance_meters: Math.round(haversineMeters(lat, lng, pLat, pLng) * 10) / 10,
        provider: "osm",
      };
    });
  })();

  const [overpassRes, nominatimRes] = await Promise.all([overpassPromise, nominatimPromise]);
  const combined = overpassRes && overpassRes.length > 0 ? overpassRes : nominatimRes;
  combined.sort((a, b) => (a.distance_meters ?? 0) - (b.distance_meters ?? 0));
  return combined.slice(0, limit);
}

export async function calculateOsmRoutes(params: {
  origin_lat: number;
  origin_lng: number;
  destination_lat: number;
  destination_lng: number;
  travel_mode: TravelMode;
  alternatives: boolean;
}): Promise<RouteOption[]> {
  const profileMap: Record<TravelMode, string> = {
    driving: "driving",
    walking: "foot",
    cycling: "bicycle",
  };
  const profile = profileMap[params.travel_mode] || "driving";
  const coords = `${params.origin_lng},${params.origin_lat};${params.destination_lng},${params.destination_lat}`;
  const query = new URLSearchParams({
    overview: "full",
    geometries: "geojson",
    steps: "true",
    alternatives: params.alternatives ? "true" : "false",
  });

  const resp = await fetch(
    `https://router.project-osrm.org/route/v1/${profile}/${coords}?${query.toString()}`,
    { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, cache: "no-store" }
  );
  if (!resp.ok) {
    throw new Error(`Routing service error (${resp.status})`);
  }
  const payload = (await resp.json()) as {
    code?: string;
    message?: string;
    routes?: Array<{
      distance: number;
      duration: number;
      geometry: { coordinates: [number, number][] };
      legs?: Array<{
        summary?: string;
        steps?: Array<{
          distance: number;
          duration: number;
          name?: string;
          maneuver?: {
            type?: string;
            modifier?: string;
            location?: [number, number];
            exit?: number;
          };
        }>;
      }>;
    }>;
  };

  if (payload.code !== "Ok" || !payload.routes?.length) {
    throw new Error(payload.message || "No route could be calculated between these points.");
  }

  return payload.routes.map((route, idx) => {
    const steps: RouteStep[] = [];
    const summaries: string[] = [];
    for (const leg of route.legs || []) {
      if (leg.summary) summaries.push(leg.summary);
      for (const s of leg.steps || []) {
        const loc = s.maneuver?.location || [params.origin_lng, params.origin_lat];
        steps.push({
          instruction: formatOsrmInstruction(s),
          distance_meters: Number(s.distance || 0),
          duration_seconds: Number(s.duration || 0),
          maneuver_type: s.maneuver?.type || "continue",
          maneuver_modifier: s.maneuver?.modifier || null,
          location: [Number(loc[0]), Number(loc[1])],
          street_name: s.name || "",
        });
      }
    }
    return {
      index: idx,
      summary: summaries.join(", ") || `Route ${idx + 1}`,
      distance_meters: Number(route.distance || 0),
      duration_seconds: Number(route.duration || 0),
      geometry: route.geometry.coordinates.map((c) => [Number(c[0]), Number(c[1])]),
      steps,
    };
  });
}
