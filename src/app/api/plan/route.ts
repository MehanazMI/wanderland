import { NextResponse } from "next/server";
import { planTrip } from "@/lib/agent";
import type { TripInput } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  let body: Partial<TripInput>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const input: TripInput = {
    origin: (body.origin || "").toString().trim() || "New York",
    destination: (body.destination || "").toString().trim() || "Boston",
    days: clampNum(body.days, 1, 30, 3),
    travelers: clampNum(body.travelers, 1, 12, 2),
  };

  try {
    const itinerary = await planTrip(input);
    return NextResponse.json({
      itinerary,
      live: !!process.env.ANTHROPIC_API_KEY,
    });
  } catch (err) {
    console.error("/api/plan error", err);
    return NextResponse.json({ error: "Planning failed" }, { status: 500 });
  }
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}
