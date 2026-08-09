"use client";

import type { Alternative } from "@/lib/types";
import { formatKg } from "@/lib/emissions";

interface Props {
  alt: Alternative;
  savingKg: number;
  applied: boolean;
  onToggle: (id: string) => void;
}

export function SwapCard({ alt, savingKg, applied, onToggle }: Props) {
  const positive = savingKg > 0.5;
  return (
    <div
      className={`card rounded-xl p-4 shadow-sm transition ${
        applied ? "ring-2 ring-emerald-500/50" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-lg">🌱</span>
            <h4 className="font-semibold">{alt.label}</h4>
            {alt.accessible && (
              <span title="Accessible" className="text-sm">
                ♿
              </span>
            )}
          </div>
          {alt.note && <p className="mt-1 text-sm opacity-70">{alt.note}</p>}
        </div>
        {positive && (
          <div className="shrink-0 rounded-lg bg-emerald-500/15 px-2 py-1 text-center">
            <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
              −{formatKg(savingKg)}
            </div>
            <div className="text-[9px] uppercase opacity-60">saved</div>
          </div>
        )}
      </div>

      <button
        onClick={() => onToggle(alt.id)}
        className={`mt-3 w-full rounded-lg px-4 py-2 text-sm font-semibold transition ${
          applied
            ? "bg-emerald-600 text-white hover:bg-emerald-700"
            : "border border-emerald-600/40 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
        }`}
      >
        {applied ? "✓ Applied — tap to undo" : "Apply this swap"}
      </button>
    </div>
  );
}
