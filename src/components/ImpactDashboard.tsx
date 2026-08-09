"use client";

import { formatKg, offsetCostUsd, treeYears } from "@/lib/emissions";

interface Props {
  currentKg: number;
  baselineKg: number;
  transportKg: number;
  lodgingKg: number;
  travelers: number;
}

export function ImpactDashboard({
  currentKg,
  baselineKg,
  transportKg,
  lodgingKg,
  travelers,
}: Props) {
  const saved = Math.max(0, baselineKg - currentKg);
  const pct = baselineKg > 0 ? Math.round((saved / baselineKg) * 100) : 0;
  const barPct = baselineKg > 0 ? Math.max(4, (currentKg / baselineKg) * 100) : 100;
  const perTraveler = travelers > 0 ? currentKg / travelers : currentKg;

  return (
    <div className="card rounded-2xl p-6 shadow-sm sticky top-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide opacity-70">
          Trip footprint
        </h2>
        {pct > 0 && (
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            ↓ {pct}% vs a typical plan
          </span>
        )}
      </div>

      <div className="mt-3 flex items-end gap-2">
        <span className="metric text-5xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
          {formatKg(currentKg)}
        </span>
        <span className="mb-2 text-sm opacity-60">CO₂e</span>
      </div>

      {/* baseline (muted) with current (green) overlay */}
      <div className="mt-4">
        <div className="h-3 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
          <div
            className="bar h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
            style={{ width: `${barPct}%` }}
          />
        </div>
        <div className="mt-1 flex justify-between text-xs opacity-60">
          <span>{saved > 0 ? `Saved ${formatKg(saved)}` : "No swaps applied yet"}</span>
          <span>Typical: {formatKg(baselineKg)}</span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3 text-center">
        <Metric label="Offset cost" value={`$${offsetCostUsd(currentKg).toFixed(0)}`} />
        <Metric label="Tree-years" value={`${Math.ceil(treeYears(currentKg))}`} />
        <Metric label="Per traveler" value={formatKg(perTraveler)} />
      </div>

      <div className="mt-5 space-y-2 border-t border-[var(--border)] pt-4 text-sm">
        <Row label="✈️ Transport" value={formatKg(transportKg)} />
        <Row label="🏨 Lodging" value={formatKg(lodgingKg)} />
      </div>

      <p className="mt-4 text-[11px] leading-relaxed opacity-50">
        Estimates use published average emission factors (DEFRA-style). For
        guidance, not certified accounting.
      </p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-black/[0.03] p-3 dark:bg-white/[0.04]">
      <div className="metric text-xl font-bold tabular-nums">{value}</div>
      <div className="mt-0.5 text-[11px] opacity-60">{label}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="opacity-70">{label}</span>
      <span className="metric font-semibold tabular-nums">{value}</span>
    </div>
  );
}
