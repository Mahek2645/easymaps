import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ recorded: true }, { status: 202 });
}
