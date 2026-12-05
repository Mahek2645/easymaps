import { NextRequest, NextResponse } from "next/server";
import { calculateOsmRoutes } from "@/lib/serverGeospatial";
import { TravelMode } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      origin_lat: number;
      origin_lng: number;
      destination_lat: number;
      destination_lng: number;
      travel_mode?: TravelMode;
      alternatives?: boolean;
    };

    const mode: TravelMode = body.travel_mode || "driving";
    const routes = await calculateOsmRoutes({
      origin_lat: Number(body.origin_lat),
      origin_lng: Number(body.origin_lng),
      destination_lat: Number(body.destination_lat),
      destination_lng: Number(body.destination_lng),
      travel_mode: mode,
      alternatives: body.alternatives ?? true,
    });

    return NextResponse.json({
      provider: "osm",
      travel_mode: mode,
      routes,
    });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Route calculation unavailable." },
      { status: 503 }
    );
  }
}
