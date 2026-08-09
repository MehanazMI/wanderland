// Deterministic emissions engine — the trust backbone of Terra.
// The LLM proposes plans; THIS code computes every CO2 number.
// Factors are approximate published averages (DEFRA-style), labeled as estimates.

import type {
  Alternative,
  Leg,
  LodgingTier,
  TransportMode,
} from "./types";

// kg CO2e per passenger-kilometre.
export const TRANSPORT_FACTORS: Record<TransportMode, number> = {
  flight: 0.24, // short/medium-haul economy
  car: 0.17, // single ICE car, per passenger approx
  bus: 0.03,
  rail: 0.035,
  ferry: 0.13,
  transit: 0.04, // subway / light rail
  bike: 0,
  walk: 0,
};

// kg CO2e per room-night by tier.
export const LODGING_FACTORS: Record<LodgingTier, number> = {
  budget: 10,
  midscale: 20,
  luxury: 40,
};

export const ECO_CERTIFIED_MULTIPLIER = 0.6; // -40% for certified green stays
export const OFFSET_USD_PER_TONNE = 20; // typical high-quality offset
export const TREE_KG_PER_YEAR = 21; // CO2 a mature tree absorbs per year
export const FLIGHT_DETOUR_FACTOR = 1.1; // routing overhead vs great-circle

// Minimal city coordinate table for great-circle distance fallback.
const CITY_COORDS: Record<string, [number, number]> = {
  "new york": [40.7128, -74.006],
  nyc: [40.7128, -74.006],
  boston: [42.3601, -71.0589],
  "washington": [38.9072, -77.0369],
  "washington dc": [38.9072, -77.0369],
  philadelphia: [39.9526, -75.1652],
  chicago: [41.8781, -87.6298],
  "los angeles": [34.0522, -118.2437],
  la: [34.0522, -118.2437],
  "san francisco": [37.7749, -122.4194],
  sf: [37.7749, -122.4194],
  seattle: [47.6062, -122.3321],
  miami: [25.7617, -80.1918],
  denver: [39.7392, -104.9903],
  austin: [30.2672, -97.7431],
  london: [51.5074, -0.1278],
  paris: [48.8566, 2.3522],
  amsterdam: [52.3676, 4.9041],
  berlin: [52.52, 13.405],
  barcelona: [41.3874, 2.1686],
  rome: [41.9028, 12.4964],
  tokyo: [35.6762, 139.6503],
  toronto: [43.6532, -79.3832],
  montreal: [45.5017, -73.5673],
};

function normCity(name: string): string {
  return name.trim().toLowerCase().replace(/,.*$/, "").trim();
}

export function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Distance between two named cities, if both are known. */
export function distanceBetween(
  from?: string,
  to?: string,
): number | undefined {
  if (!from || !to) return undefined;
  const a = CITY_COORDS[normCity(from)];
  const b = CITY_COORDS[normCity(to)];
  if (!a || !b) return undefined;
  return Math.round(haversineKm(a, b));
}

export function coordsFor(name: string): [number, number] | undefined {
  return CITY_COORDS[normCity(name)];
}

/** kg CO2e for a single leg, given the number of travelers. */
export function co2ForLeg(leg: Leg, travelers: number): number {
  if (leg.type === "transport" && leg.mode) {
    const km =
      leg.distanceKm ?? distanceBetween(leg.from, leg.to) ?? 0;
    const perPax = TRANSPORT_FACTORS[leg.mode] ?? 0;
    const detour = leg.mode === "flight" ? FLIGHT_DETOUR_FACTOR : 1;
    return perPax * km * detour * travelers;
  }
  if (leg.type === "lodging" && leg.lodgingTier) {
    const nights = leg.nights ?? 1;
    const rooms = Math.max(1, Math.ceil(travelers / 2));
    const base = LODGING_FACTORS[leg.lodgingTier] ?? 0;
    const eco = leg.ecoCertified ? ECO_CERTIFIED_MULTIPLIER : 1;
    return base * eco * nights * rooms;
  }
  return 0; // activities treated as negligible for this estimate
}

/** Overlay an alternative's fields onto its target leg. */
export function applyAlternative(leg: Leg, alt: Alternative): Leg {
  return { ...leg, ...alt.swapTo };
}

export interface Totals {
  totalKg: number;
  transportKg: number;
  lodgingKg: number;
  byLeg: Record<string, number>;
}

/**
 * Compute totals for a set of legs with a set of applied alternatives.
 * Alternatives are matched to their leg and overlaid before calculation.
 */
export function computeTotals(
  legs: Leg[],
  alternatives: Alternative[],
  appliedIds: Set<string>,
  travelers: number,
): Totals {
  const applied = alternatives.filter((a) => appliedIds.has(a.id));
  const byLegAlt = new Map<string, Alternative>();
  for (const a of applied) byLegAlt.set(a.legId, a); // last one wins per leg

  const byLeg: Record<string, number> = {};
  let transportKg = 0;
  let lodgingKg = 0;

  for (const leg of legs) {
    const alt = byLegAlt.get(leg.id);
    const effective = alt ? applyAlternative(leg, alt) : leg;
    const kg = co2ForLeg(effective, travelers);
    byLeg[leg.id] = kg;
    if (effective.type === "transport") transportKg += kg;
    else if (effective.type === "lodging") lodgingKg += kg;
  }

  return {
    totalKg: transportKg + lodgingKg,
    transportKg,
    lodgingKg,
    byLeg,
  };
}

export function offsetCostUsd(kg: number): number {
  return (kg / 1000) * OFFSET_USD_PER_TONNE;
}

export function treeYears(kg: number): number {
  return kg / TREE_KG_PER_YEAR;
}

export function formatKg(kg: number): string {
  if (kg >= 1000) return `${(kg / 1000).toFixed(2)} t`;
  return `${Math.round(kg)} kg`;
}
