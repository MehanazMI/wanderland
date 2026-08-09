# 🌍 Terra — Carbon-Aware AI Trip Planner

Plan any trip, see its **carbon footprint per leg**, and apply **greener swaps** — watch the CO₂ drop in real time. Built for the *Sustainability & Future of Travel* track.

## The idea

Travelers care about their footprint but have no easy way to see or shrink it while planning. Terra:

1. Builds the itinerary a **typical traveler** would book (fly + standard hotel + rental car).
2. Scores **carbon per leg** and for the whole trip.
3. Proposes **greener swaps** (train vs flight, eco-certified stay, transit vs car) with **quantified CO₂ + $ savings**.
4. Speaks a summary aloud (accessibility) and flags accessible options.

**Design principle: the LLM proposes, deterministic code computes.** Claude plans; [`src/lib/emissions.ts`](src/lib/emissions.ts) calculates every CO₂ number from published emission factors — so the figures are consistent and defensible, never hallucinated.

## Run it

```bash
npm install
npm run dev
# http://localhost:3000
```

It runs immediately in **demo mode** (deterministic itinerary + math, no external calls). Add keys to go live — all optional:

```bash
cp .env.example .env.local
```

| Key | Powers | Without it |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Claude builds a real, trip-specific itinerary | Deterministic mock itinerary |
| `TAVILY_API_KEY` | Names a real eco-certified hotel for the destination | Generic "Green Key" placeholder |
| `ELEVENLABS_API_KEY` | Spoken trip summary (accessibility) | Voice button shows a hint |

## 2-minute demo script

1. Land on the page → **Plan trip** (defaults to New York → Boston, 3 days, 2).
2. Point at the itinerary: each leg has a **CO₂ score**; total **404 kg** in the dashboard.
3. Tap **"Take the train instead of flying"** → the footprint bar **drops live** to ~124 kg.
4. Tap **"Choose an eco-certified stay"** → now **↓73%, 108 kg**, offset cost falls to **$2**.
5. Tap **🔈 Read the summary** → Terra speaks the impact (ElevenLabs).
6. Close: *"Same trip, same fun — 73% less carbon, and a business model in the offset + booking layer."*

## Stack

Next.js 16 (App Router) · React 19 · Tailwind v4 · TypeScript · Anthropic SDK · Tavily · ElevenLabs.

- Emissions engine: [`src/lib/emissions.ts`](src/lib/emissions.ts)
- Planning agent (Claude + mock fallback): [`src/lib/agent.ts`](src/lib/agent.ts)
- API routes: [`src/app/api/plan`](src/app/api/plan/route.ts), [`src/app/api/voice`](src/app/api/voice/route.ts)
- UI: [`src/app/page.tsx`](src/app/page.tsx) + `src/components/*`

## Next steps (pitch)

Real rail/flight pricing APIs, one-tap verified carbon offsets, booking affiliate revenue (Stay22), corporate travel-policy mode, and per-traveler impact accounts. Emission factors are approximate averages, clearly labeled as estimates.
