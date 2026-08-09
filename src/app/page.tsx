"use client";

import { useCallback, useMemo, useState } from "react";
import type { Alternative, Itinerary, Leg } from "@/lib/types";
import {
  applyAlternative,
  co2ForLeg,
  computeTotals,
  formatKg,
  offsetCostUsd,
  treeYears,
} from "@/lib/emissions";
import { ImpactDashboard } from "@/components/ImpactDashboard";
import { ItineraryLeg } from "@/components/ItineraryLeg";
import { SwapCard } from "@/components/SwapCard";

export default function Home() {
  const [origin, setOrigin] = useState("New York");
  const [destination, setDestination] = useState("Boston");
  const [days, setDays] = useState(3);
  const [travelers, setTravelers] = useState(2);

  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [applied, setApplied] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const plan = useCallback(async () => {
    setLoading(true);
    setError(null);
    setApplied(new Set());
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin, destination, days, travelers }),
      });
      if (!res.ok) throw new Error("Planning failed");
      const data = await res.json();
      setItinerary(data.itinerary as Itinerary);
      setLive(!!data.live);
    } catch {
      setError("Could not plan the trip. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [origin, destination, days, travelers]);

  const toggle = useCallback((id: string) => {
    setApplied((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const legs = itinerary?.legs ?? [];
  const alternatives = itinerary?.alternatives ?? [];

  const totals = useMemo(
    () => computeTotals(legs, alternatives, applied, travelers),
    [legs, alternatives, applied, travelers],
  );
  const baseline = useMemo(
    () => computeTotals(legs, alternatives, new Set<string>(), travelers),
    [legs, alternatives, travelers],
  );

  // effective (possibly swapped) leg for rendering
  const appliedByLeg = useMemo(() => {
    const m = new Map<string, Alternative>();
    for (const a of alternatives) if (applied.has(a.id)) m.set(a.legId, a);
    return m;
  }, [alternatives, applied]);

  const speak = useCallback(async () => {
    if (!itinerary) return;
    setVoiceMsg(null);
    const saved = Math.max(0, baseline.totalKg - totals.totalKg);
    const pct =
      baseline.totalKg > 0 ? Math.round((saved / baseline.totalKg) * 100) : 0;
    const text =
      `Your trip from ${itinerary.trip.origin} to ${itinerary.trip.destination} ` +
      `has an estimated footprint of ${formatKg(totals.totalKg)} of CO2. ` +
      (pct > 0
        ? `By applying greener swaps, you've cut it by ${pct} percent, saving ${formatKg(saved)}. `
        : `Apply a greener swap to start cutting it. `) +
      `That's about ${Math.ceil(treeYears(totals.totalKg))} tree-years, ` +
      `or ${offsetCostUsd(totals.totalKg).toFixed(0)} dollars to offset.`;
    try {
      setSpeaking(true);
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (res.status === 501) {
        setVoiceMsg("Voice is off — add an ElevenLabs key to enable it.");
        return;
      }
      if (!res.ok) {
        setVoiceMsg("Voice playback failed.");
        return;
      }
      const blob = await res.blob();
      const audio = new Audio(URL.createObjectURL(blob));
      await audio.play();
    } catch {
      setVoiceMsg("Voice playback failed.");
    } finally {
      setSpeaking(false);
    }
  }, [itinerary, totals.totalKg, baseline.totalKg]);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      {/* Header */}
      <header className="mb-8 flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🌍</span>
          <h1 className="text-2xl font-bold tracking-tight">Terra</h1>
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            carbon-aware trip planner
          </span>
        </div>
        <p className="text-sm opacity-70">
          Plan a trip, see its footprint, and apply greener swaps — watch the CO₂ drop in real time.
        </p>
      </header>

      {/* Trip form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          plan();
        }}
        className="card mb-8 grid grid-cols-2 gap-3 rounded-2xl p-4 shadow-sm sm:grid-cols-5"
      >
        <Field label="From">
          <input
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            className="input"
            placeholder="New York"
          />
        </Field>
        <Field label="To">
          <input
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="input"
            placeholder="Boston"
          />
        </Field>
        <Field label="Days">
          <input
            type="number"
            min={1}
            max={30}
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="input"
          />
        </Field>
        <Field label="Travelers">
          <input
            type="number"
            min={1}
            max={12}
            value={travelers}
            onChange={(e) => setTravelers(Number(e.target.value))}
            className="input"
          />
        </Field>
        <div className="col-span-2 flex items-end sm:col-span-1">
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-600 px-4 py-2 font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {loading ? "Planning…" : "Plan trip"}
          </button>
        </div>
      </form>

      {error && (
        <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {!itinerary && !loading && <EmptyState />}

      {itinerary && (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          {/* Left: itinerary + swaps */}
          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-sm opacity-70">{itinerary.trip.summary}</p>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  live
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                }`}
              >
                {live ? "Claude live" : "demo mode"}
              </span>
            </div>

            <div className="space-y-3">
              {legs.map((leg) => {
                const alt = appliedByLeg.get(leg.id);
                const effective: Leg = alt ? applyAlternative(leg, alt) : leg;
                return (
                  <ItineraryLeg
                    key={leg.id}
                    leg={effective}
                    kg={totals.byLeg[leg.id] ?? 0}
                    swapped={!!alt}
                  />
                );
              })}
            </div>

            {alternatives.length > 0 && (
              <>
                <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide opacity-70">
                  🌱 Greener swaps
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {alternatives.map((alt) => {
                    const leg = legs.find((l) => l.id === alt.legId);
                    const saving = leg
                      ? co2ForLeg(leg, travelers) -
                        co2ForLeg(applyAlternative(leg, alt), travelers)
                      : 0;
                    return (
                      <SwapCard
                        key={alt.id}
                        alt={alt}
                        savingKg={saving}
                        applied={applied.has(alt.id)}
                        onToggle={toggle}
                      />
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Right: impact dashboard + voice */}
          <div>
            <ImpactDashboard
              currentKg={totals.totalKg}
              baselineKg={baseline.totalKg}
              transportKg={totals.transportKg}
              lodgingKg={totals.lodgingKg}
              travelers={travelers}
            />
            <button
              onClick={speak}
              disabled={speaking}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium transition hover:bg-black/[0.03] disabled:opacity-60 dark:hover:bg-white/[0.04]"
            >
              {speaking ? "🔊 Speaking…" : "🔈 Read the summary"}
            </button>
            {voiceMsg && (
              <p className="mt-2 text-center text-xs opacity-60">{voiceMsg}</p>
            )}
          </div>
        </div>
      )}

      <footer className="mt-16 border-t border-[var(--border)] pt-6 text-center text-xs opacity-50">
        Terra · Sustainability &amp; Future of Travel · Powered by Claude, Tavily &amp; ElevenLabs
      </footer>
    </main>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium opacity-60">{label}</span>
      {children}
    </label>
  );
}

function EmptyState() {
  return (
    <div className="card rounded-2xl p-10 text-center shadow-sm">
      <div className="text-4xl">🧭</div>
      <h2 className="mt-3 text-lg font-semibold">Plan your first low-carbon trip</h2>
      <p className="mx-auto mt-1 max-w-md text-sm opacity-70">
        Try <strong>New York → Boston</strong>, 3 days, 2 travelers. Terra builds a
        realistic itinerary, scores every leg&apos;s carbon, and shows greener swaps
        you can apply with one tap.
      </p>
    </div>
  );
}
