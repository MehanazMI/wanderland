"use client";

import type { Leg } from "@/lib/types";
import { formatKg } from "@/lib/emissions";

const MODE_ICON: Record<string, string> = {
  flight: "✈️",
  car: "🚗",
  bus: "🚌",
  rail: "🚆",
  ferry: "⛴️",
  transit: "🚇",
  bike: "🚲",
  walk: "🚶",
};

const TYPE_ICON: Record<string, string> = {
  transport: "🧭",
  lodging: "🏨",
  activity: "📸",
};

interface Props {
  leg: Leg;
  kg: number;
  swapped?: boolean;
}

export function ItineraryLeg({ leg, kg, swapped }: Props) {
  const icon =
    leg.type === "transport" && leg.mode
      ? MODE_ICON[leg.mode] ?? TYPE_ICON.transport
      : TYPE_ICON[leg.type];

  return (
    <div
      className={`card flex items-start gap-4 rounded-xl p-4 shadow-sm transition ${
        swapped ? "ring-2 ring-emerald-500/40" : ""
      }`}
    >
      <div className="text-2xl leading-none">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-semibold">{leg.title}</h3>
          {swapped && (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-600 dark:text-emerald-400">
              greener
            </span>
          )}
          {leg.accessible && (
            <span title="Accessible option" className="text-sm">
              ♿
            </span>
          )}
        </div>
        {leg.detail && (
          <p className="mt-0.5 truncate text-sm opacity-70">{leg.detail}</p>
        )}
        <div className="mt-1 flex flex-wrap gap-x-3 text-xs opacity-55">
          {leg.distanceKm ? <span>{Math.round(leg.distanceKm)} km</span> : null}
          {leg.nights ? <span>{leg.nights} nights</span> : null}
          {leg.ecoCertified ? <span>eco-certified</span> : null}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className="metric font-bold tabular-nums">{formatKg(kg)}</div>
        <div className="text-[10px] uppercase opacity-50">CO₂e</div>
      </div>
    </div>
  );
}
