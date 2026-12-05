import { NextRequest, NextResponse } from "next/server";
import { reverseOsmGeocode } from "@/lib/serverGeospatial";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return NextResponse.json({ detail: "Valid lat and lng are required." }, { status: 400 });
  }
  try {
    const result = await reverseOsmGeocode(lat, lng);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Reverse geocode unavailable." },
      { status: 503 }
    );
  }
}
