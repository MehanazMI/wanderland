// Terra planning agent. Claude PROPOSES a structured itinerary (a realistic
// default plan + greener alternatives). It never computes CO2 — emissions.ts
// does that. Falls back to a deterministic mock when no ANTHROPIC_API_KEY.

import Anthropic from "@anthropic-ai/sdk";
import type { Alternative, Itinerary, Leg, TripInput } from "./types";
import { distanceBetween } from "./emissions";
import { searchEcoStay } from "./tavily";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5";

// JSON schema handed to Claude via a forced tool call, so output is structured.
const ITINERARY_TOOL: Anthropic.Tool = {
  name: "emit_itinerary",
  description:
    "Return a realistic DEFAULT travel itinerary a typical traveler would book, plus greener alternatives. Do NOT compute carbon; only describe legs.",
  input_schema: {
    type: "object",
    properties: {
      summary: {
        type: "string",
        description: "One friendly sentence describing the trip.",
      },
      legs: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["transport", "lodging", "activity"] },
            title: { type: "string" },
            detail: { type: "string" },
            day: { type: "number" },
            from: { type: "string" },
            to: { type: "string" },
            mode: {
              type: "string",
              enum: ["flight", "car", "bus", "rail", "ferry", "transit", "bike", "walk"],
            },
            distanceKm: { type: "number", description: "Great-circle estimate in km." },
            nights: { type: "number" },
            lodgingTier: { type: "string", enum: ["budget", "midscale", "luxury"] },
            ecoCertified: { type: "boolean" },
            accessible: { type: "boolean" },
          },
          required: ["type", "title"],
        },
      },
      alternatives: {
        type: "array",
        description: "Greener swaps for specific legs (by 0-based leg index).",
        items: {
          type: "object",
          properties: {
            legIndex: { type: "number" },
            label: { type: "string" },
            note: { type: "string" },
            accessible: { type: "boolean" },
            swapTo: {
              type: "object",
              properties: {
                mode: {
                  type: "string",
                  enum: ["flight", "car", "bus", "rail", "ferry", "transit", "bike", "walk"],
                },
                lodgingTier: { type: "string", enum: ["budget", "midscale", "luxury"] },
                ecoCertified: { type: "boolean" },
                distanceKm: { type: "number" },
                title: { type: "string" },
                detail: { type: "string" },
              },
            },
          },
          required: ["legIndex", "label", "swapTo"],
        },
      },
    },
    required: ["summary", "legs", "alternatives"],
  },
};

const SYSTEM = `You are Terra, a carbon-aware travel planner.
Given a trip, produce the DEFAULT itinerary a typical, convenience-first traveler would actually book (e.g. fly for medium/long distances, a standard midscale hotel, a rental car locally). Then propose 2-4 GREENER ALTERNATIVES that cut emissions (e.g. take the train instead of flying when reasonable, choose an eco-certified stay, use transit/walking instead of a car).
Rules:
- Keep it realistic and specific to the cities named.
- Provide great-circle distanceKm estimates for transport legs.
- Do NOT mention or invent CO2 numbers — only describe the legs and swaps.
- Prefer rail over flight only for trips under ~1500 km.
Call emit_itinerary exactly once.`;

function isConfigured(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

export async function planTrip(input: TripInput): Promise<Itinerary> {
  if (!isConfigured()) return mockItinerary(input);
  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 2000,
      system: SYSTEM,
      tools: [ITINERARY_TOOL],
      tool_choice: { type: "tool", name: "emit_itinerary" },
      messages: [
        {
          role: "user",
          content: `Plan a trip from ${input.origin} to ${input.destination} for ${input.travelers} traveler(s) over ${input.days} day(s).`,
        },
      ],
    });
    const toolUse = msg.content.find((c) => c.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") return mockItinerary(input);
    return await normalize(toolUse.input as RawItinerary, input);
  } catch (err) {
    console.error("planTrip: falling back to mock —", err);
    return mockItinerary(input);
  }
}

interface RawLeg extends Partial<Leg> {
  type: Leg["type"];
  title: string;
}
interface RawAlt {
  legIndex: number;
  label: string;
  note?: string;
  accessible?: boolean;
  swapTo: Alternative["swapTo"];
}
interface RawItinerary {
  summary?: string;
  legs: RawLeg[];
  alternatives?: RawAlt[];
}

async function normalize(
  raw: RawItinerary,
  input: TripInput,
): Promise<Itinerary> {
  const legs: Leg[] = (raw.legs || []).map((l, i) => ({
    ...l,
    id: `leg-${i}`,
    // backfill distance from our city table when the model omits it
    distanceKm:
      l.type === "transport"
        ? l.distanceKm ?? distanceBetween(l.from ?? input.origin, l.to ?? input.destination)
        : l.distanceKm,
  }));

  const alternatives: Alternative[] = [];
  const rawAlts = raw.alternatives || [];
  for (let i = 0; i < rawAlts.length; i++) {
    const a = rawAlts[i];
    const target = legs[a.legIndex];
    if (!target) continue;
    let note = a.note;
    // Enrich an eco-lodging swap with a real name via Tavily.
    if (a.swapTo?.ecoCertified && target.type === "lodging") {
      const name = await searchEcoStay(input.destination);
      if (name) note = note ? `${note} (${name})` : `Switch to ${name}.`;
    }
    alternatives.push({
      id: `alt-${i}`,
      legId: target.id,
      label: a.label,
      note,
      accessible: a.accessible,
      swapTo: a.swapTo || {},
    });
  }

  return {
    trip: { ...input, summary: raw.summary || `Trip to ${input.destination}` },
    legs,
    alternatives,
  };
}

/**
 * Deterministic fallback that works for any known city pair (and reasonably
 * for unknown ones). Produces a fly + midscale-hotel + local-car default plan
 * with rail / eco-stay / transit greener swaps.
 */
export async function mockItinerary(input: TripInput): Promise<Itinerary> {
  const { origin, destination, days, travelers } = input;
  const dist = distanceBetween(origin, destination) ?? 500;
  const nights = Math.max(1, days - 1);
  const longHaul = dist > 1500;

  const legs: Leg[] = [
    {
      id: "leg-0",
      type: "transport",
      title: `${origin} → ${destination}`,
      detail: `Round-trip flight, economy`,
      mode: "flight",
      from: origin,
      to: destination,
      distanceKm: dist * 2, // round trip
      day: 1,
    },
    {
      id: "leg-1",
      type: "lodging",
      title: `${nights}-night stay in ${destination}`,
      detail: "Standard midscale hotel, downtown",
      lodgingTier: "midscale",
      nights,
      day: 1,
    },
    {
      id: "leg-2",
      type: "transport",
      title: `Getting around ${destination}`,
      detail: "Rental car for the stay",
      mode: "car",
      distanceKm: 40 * days,
      day: 1,
    },
    {
      id: "leg-3",
      type: "activity",
      title: `Explore ${destination}`,
      detail: "Local sights, food, and neighborhoods",
      day: 2,
    },
  ];

  const ecoName = await searchEcoStay(destination);
  const alternatives: Alternative[] = [];

  if (!longHaul) {
    alternatives.push({
      id: "alt-0",
      legId: "leg-0",
      label: "Take the train instead of flying",
      note: `Rail between ${origin} and ${destination} cuts most of the trip's footprint.`,
      accessible: true,
      swapTo: {
        mode: "rail",
        title: `${origin} → ${destination} by train`,
        detail: "Round-trip intercity rail",
      },
    });
  } else {
    alternatives.push({
      id: "alt-0",
      legId: "leg-0",
      label: "Fly economy & offset (skip premium cabins)",
      note: "Economy seating packs more travelers per flight, cutting per-person emissions.",
      swapTo: { detail: "Economy round-trip flight" },
    });
  }

  alternatives.push({
    id: "alt-1",
    legId: "leg-1",
    label: "Choose an eco-certified stay",
    note: ecoName ? `Switch to ${ecoName}.` : "Pick a Green Key / LEED-certified hotel.",
    accessible: true,
    swapTo: { ecoCertified: true, detail: "Eco-certified hotel" },
  });

  alternatives.push({
    id: "alt-2",
    legId: "leg-2",
    label: "Use public transit & walking",
    note: "Skip the rental car — most city cores are walkable and transit-connected.",
    accessible: true,
    swapTo: {
      mode: "transit",
      title: `Getting around ${destination} car-free`,
      detail: "Public transit + walking",
    },
  });

  return {
    trip: {
      ...input,
      summary: `A ${days}-day trip from ${origin} to ${destination} for ${travelers}.`,
    },
    legs,
    alternatives,
  };
}
