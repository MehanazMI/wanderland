// Shared domain types for Terra — carbon-aware trip planner.

export type LegType = "transport" | "lodging" | "activity";

export type TransportMode =
  | "flight"
  | "car"
  | "bus"
  | "rail"
  | "ferry"
  | "transit"
  | "bike"
  | "walk";

export type LodgingTier = "budget" | "midscale" | "luxury";

export interface Leg {
  id: string;
  type: LegType;
  title: string;
  detail?: string;
  day?: number;
  // transport
  from?: string;
  to?: string;
  mode?: TransportMode;
  distanceKm?: number;
  // lodging
  nights?: number;
  lodgingTier?: LodgingTier;
  ecoCertified?: boolean;
  // shared
  accessible?: boolean;
}

/** A greener swap Terra proposes for a specific leg. */
export interface Alternative {
  id: string;
  legId: string;
  label: string;
  note?: string;
  accessible?: boolean;
  // the fields to overlay onto the target leg when applied
  swapTo: Partial<
    Pick<
      Leg,
      | "mode"
      | "lodgingTier"
      | "ecoCertified"
      | "distanceKm"
      | "title"
      | "detail"
    >
  >;
}

export interface TripInput {
  origin: string;
  destination: string;
  days: number;
  travelers: number;
}

export interface Itinerary {
  trip: TripInput & { summary: string };
  legs: Leg[];
  alternatives: Alternative[];
}
