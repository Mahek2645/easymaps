import { NextRequest, NextResponse } from "next/server";
import { searchOsmPlaces } from "@/lib/serverGeospatial";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  if (q.length < 2) {
    return NextResponse.json({ detail: "Query must be at least 2 characters." }, { status: 400 });
  }
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");
  const lat = latParam !== null ? Number(latParam) : undefined;
  const lng = lngParam !== null ? Number(lngParam) : undefined;

  try {
    const results = await searchOsmPlaces(q, lat, lng);
    return NextResponse.json({ query: q, provider: "osm", results });
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Place search unavailable." },
      { status: 503 }
    );
  }
}
