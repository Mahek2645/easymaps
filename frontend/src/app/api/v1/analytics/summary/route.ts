import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ total_events: 0, event_counts: {} });
}
