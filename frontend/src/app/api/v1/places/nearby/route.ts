import { NextRequest, NextResponse } from "next/server";
import { nearbyOsmPlaces } from "@/lib/serverGeospatial";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const category = searchParams.get("category") || "";
  const radiusM = Number(searchParams.get("radius_m") || "5000");

  if (Number.isNaN(lat) || Number.isNaN(lng) || !category) {
    return NextResponse.json(
      { detail: "Valid lat, lng, and category are required." },
      { status: 400 }
    );
  }

  try {
    const results = await nearbyOsmPlaces(lat, lng, category, radiusM);
    return NextResponse.json({ query: category, provider: "osm", results });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Nearby places service unavailable." },
      { status: 503 }
    );
  }
}
