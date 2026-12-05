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

const NOMINATIM_CATEGORY_TERMS: Record<string, string[]> = {
  hospital: ["hospital", "clinic"],
  railway: ["railway station", "station"],
  bus: ["bus stand", "bus stop"],
  airport: ["airport"],
  restaurant: ["restaurant", "hotel"],
  atm: ["atm", "bank"],
  petrol: ["petrol pump", "fuel"],
  pharmacy: ["pharmacy", "medical"],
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
    const terms = NOMINATIM_CATEGORY_TERMS[category] || [category];
    const maxMeters = category === "airport" ? 200_000 : 80_000;

    type NomItem = {
      osm_type?: string;
      osm_id?: number | string;
      lat: string;
      lon: string;
      name?: string;
      display_name?: string;
    };

    const queryNom = async (q: string, rM: number, bounded: boolean): Promise<NomItem[]> => {
      const degLat = Math.max(0.05, rM / 111_000);
      const degLng = Math.max(
        0.05,
        rM / (111_000 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)))
      );
      const params = new URLSearchParams({
        q,
        format: "jsonv2",
        addressdetails: "1",
        countrycodes: "in",
        viewbox: `${lng - degLng},${lat + degLat},${lng + degLng},${lat - degLat}`,
        bounded: bounded ? "1" : "0",
        limit: String(limit),
      });
      const resp = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        cache: "no-store",
      });
      if (!resp.ok) return [];
      return (await resp.json()) as NomItem[];
    };

    const collected: NomItem[] = [];
    const seen = new Set<string>();
    const addItems = (items: NomItem[]) => {
      for (const it of items) {
        const pid = `${it.osm_type || ""}:${it.osm_id || ""}`;
        if (!seen.has(pid)) {
          seen.add(pid);
          collected.push(it);
        }
      }
    };

    addItems(await queryNom(terms[0], effectiveRadius, category !== "airport"));

    if (collected.length < 4) {
      const altTerm = terms[1] || terms[0];
      addItems(await queryNom(altTerm, Math.max(effectiveRadius, 25000), true));
    }

    if (collected.length === 0) {
      addItems(await queryNom(terms[0], Math.max(effectiveRadius, 35000), false));
    }

    return collected
      .map((item) => {
        const pLat = Number(item.lat);
        const pLng = Number(item.lon);
        const dist = haversineMeters(lat, lng, pLat, pLng);
        const display = item.display_name || terms[0];
        return {
          place_id: `osm:${item.osm_type || "n"}:${item.osm_id || ""}`,
          name: item.name || display.split(",")[0].trim(),
          display_name: display,
          category,
          latitude: pLat,
          longitude: pLng,
          distance_meters: Math.round(dist * 10) / 10,
          provider: "osm",
        };
      })
      .filter((r) => (r.distance_meters ?? 0) <= maxMeters);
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
  if (params.travel_mode === "train") {
    const [oStations, dStations] = await Promise.all([
      nearbyOsmPlaces(params.origin_lat, params.origin_lng, "railway", 20000, 3).catch(() => []),
      nearbyOsmPlaces(params.destination_lat, params.destination_lng, "railway", 20000, 3).catch(() => []),
    ]);
    if (oStations[0] && dStations[0] && oStations[0].place_id !== dStations[0].place_id) {
      const oSt = oStations[0];
      const dSt = dStations[0];
      const leg1Dist = haversineMeters(params.origin_lat, params.origin_lng, oSt.latitude, oSt.longitude) * 1.2;
      const railDist = haversineMeters(oSt.latitude, oSt.longitude, dSt.latitude, dSt.longitude) * 1.12;
      const leg3Dist = haversineMeters(dSt.latitude, dSt.longitude, params.destination_lat, params.destination_lng) * 1.2;
      const leg1Dur = Math.max(60, leg1Dist / 6.5);
      const railDur = Math.max(180, railDist / 12.5 + 300);
      const leg3Dur = Math.max(60, leg3Dist / 6.5);
      return [
        {
          index: 0,
          summary: `${oSt.name} → ${dSt.name}`,
          distance_meters: Math.round((leg1Dist + railDist + leg3Dist) * 10) / 10,
          duration_seconds: Math.round((leg1Dur + railDur + leg3Dur) * 10) / 10,
          geometry: [
            [params.origin_lng, params.origin_lat],
            [oSt.longitude, oSt.latitude],
            [dSt.longitude, dSt.latitude],
            [params.destination_lng, params.destination_lat],
          ],
          steps: [
            {
              instruction: `Head to ${oSt.name}`,
              distance_meters: Math.round(leg1Dist),
              duration_seconds: Math.round(leg1Dur),
              maneuver_type: "depart",
              location: [params.origin_lng, params.origin_lat],
              street_name: oSt.name,
            },
            {
              instruction: `Take train from ${oSt.name} to ${dSt.name}`,
              distance_meters: Math.round(railDist),
              duration_seconds: Math.round(railDur),
              maneuver_type: "continue",
              location: [oSt.longitude, oSt.latitude],
              street_name: `${oSt.name} - ${dSt.name}`,
            },
            {
              instruction: `Arrive at ${dSt.name} and continue to destination`,
              distance_meters: Math.round(leg3Dist),
              duration_seconds: Math.round(leg3Dur),
              maneuver_type: "arrive",
              location: [dSt.longitude, dSt.latitude],
              street_name: dSt.name,
            },
          ],
        },
      ];
    }
  }

  const profileMap: Record<TravelMode, string> = {
    driving: "driving",
    bus: "driving",
    train: "driving",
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
    const dist = Number(route.distance || 0);
    let dur = Number(route.duration || 0);
    let summary = summaries.join(", ") || `Route ${idx + 1}`;
    if (params.travel_mode === "bus") {
      dur = Math.round(dur * 1.35 + 180);
      summary = `Bus route via ${summary}`;
    } else if (params.travel_mode === "train") {
      dur = Math.round(dist / 12.5 + 300);
      summary = `Rail corridor (${summary})`;
    }
    return {
      index: idx,
      summary,
      distance_meters: dist,
      duration_seconds: dur,
      geometry: route.geometry.coordinates.map((c) => [Number(c[0]), Number(c[1])]),
      steps,
    };
  });
}
