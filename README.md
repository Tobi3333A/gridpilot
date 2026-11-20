# Water Watch

**Cooling the AI buildout without draining the town.**

Live app: https://gridpilot-chi.vercel.app

Built for the BE Smart Hackathon 2026, *Powering the AI Buildout* challenge. (The repo is named `gridpilot`; the product is called Water Watch.)

## The problem

Data centers cool their servers in one of two main ways:

- **Evaporative cooling** uses a lot of water but less electricity.
- **Dry cooling** uses almost no water but more electricity.

Today, operators switch between them by hand. In a drought, using water angers the town. During a grid peak, using extra electricity strains the grid. Towns are blocking projects over water, and operators have no easy way to show a water department how they adjust cooling when conditions change.

## What Water Watch does

Water Watch pulls three free public data sources for Charlotte, NC (Mecklenburg County), plans the cooling mode for each of the next **72 hours**, and has AI explain every switch in plain English. The operator can approve the plan or override any hour, and the town gets a public page that shows whether the facility kept its water promise.

The buyer is the data center operator. The people it has to satisfy are the town's water department and the residents.

## The two screens

**Operator view** (for the data center)
- Live Charlotte weather, grid demand and drought status, with a 72-hour plan.
- A **What-If panel**, including a "July heat wave" preset (+30°F, drought D1, grid peak on afternoons). A "Simulated" tag shows whenever conditions are not live.
- AI explanation cards for each cooling switch, using only numbers from the plan.
- **Override** any hour (a written reason is required) and **Approve plan**. Both are written to the ledger.
- If a data feed is down, a banner says so and the Approve button is disabled.

**Public view** (for the town)
- A badge: **Promise Kept**, **Variance Under Review**, or **No plan yet**.
- Gallons used today against the drought water cap, the current cooling mode, gallons per kWh, and overrides today.
- A plain-language AI report in **English and Español**.
- The latest ledger entries, a **Verify ledger** button, and a **Download CSV** button.

## Data sources

| Source | What it gives us | Details |
| --- | --- | --- |
| **NOAA** (`api.weather.gov`) | Hourly temperature and humidity forecast | Charlotte, 72 hours. No key needed. |
| **U.S. Drought Monitor** | Drought level | Mecklenburg County (FIPS 37119), latest weekly map. The level is the worst category (D0 to D4) covering at least 30% of the county. No key needed. |
| **EIA-930** | Grid demand and stress | Duke Energy Carolinas (respondent code `DUK`). Uses the day-ahead forecast when available, otherwise the average of the same hour over the last 3 days. Grid stress compares projected demand to the last 7 days' maximum. Needs a free EIA API key. |

Every feed has an 8-second timeout, is cached in memory for 15 minutes, and falls back to backup data (status `fallback`) instead of crashing. When a feed is on backup data, the Operator screen shows a warning and blocks approval, and the public page keeps showing the last approved plan.

## Facility numbers are modeled

The facility is **synthetic: a 120 MW hybrid-cooled data center** that can run evaporative, dry, or a 50/50 hybrid. Its water use, cooling electricity, gallons-per-kWh ratio and cost are **modeled** from the weather, using a wet-bulb temperature formula (Stull, 2011) and simple published-range assumptions. They are not meter readings, and the app labels them "modeled". Only the weather, drought and grid data are real.

The decision rules are simple and public, checked in this order:

1. Drought D1 or worse **and** grid peak: hybrid cooling.
2. Drought D1 or worse: dry cooling.
3. Grid peak or elevated: evaporative cooling (save electricity when the grid needs it).
4. Very humid air (wet-bulb above 75°F): hybrid cooling.
5. Otherwise: evaporative cooling.

## Tamper-proof ledger

Every approval and override is saved in a **hash-chain ledger**. Each entry stores the SHA-256 hash of its own contents plus the previous entry's hash, so changing any old entry breaks every hash after it. The **Verify ledger** button recomputes the whole chain and reports either "untampered" or the first broken entry. The ledger can be exported as CSV. The exact JSON text that was hashed is stored with each entry, so verification does not depend on how the database orders JSON keys.

## AI explanations

Plan explanations and the public report are written by Claude (`claude-sonnet-5-5`) on the server. The prompts allow only numbers that appear in the input data, ask for JSON only, and retry once if the reply cannot be parsed.

## Tech stack

- **Next.js 16** (App Router), **React 19**, **TypeScript**, **Tailwind 4**
- **pnpm** (never npm)
- **Recharts** for charts
- **Claude API** through `@anthropic-ai/sdk`
- **Supabase** (one table, `ledger`) for the hash-chain ledger
- Node's built-in `crypto` for SHA-256
- Deployed on **Vercel**

## Run it locally

You need Node.js and pnpm (`npm install -g pnpm` once if `pnpm` is not found).

```bash
git clone https://github.com/Tobi3333A/gridpilot.git
cd gridpilot
pnpm install
```

Create a file named `.env.local` in the project root with these four variables (use your own values, and never commit this file):

```
ANTHROPIC_API_KEY=
EIA_API_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

- `ANTHROPIC_API_KEY` and `EIA_API_KEY` are **server-only**. Never give them a `NEXT_PUBLIC_` prefix.
- Get a free EIA key at https://www.eia.gov/opendata.
- Create a Supabase project and run `supabase/schema.sql` once in its SQL Editor to create the `ledger` table.

Then start the app:

```bash
pnpm dev
```

Open http://localhost:3000. Other useful commands:

```bash
pnpm tsc --noEmit                    # type check
pnpm tsx scripts/check-engine.ts     # check the cooling model and decision rules
```

Without the Anthropic or EIA keys the app still runs: EIA falls back to backup data, and the AI explanations and report return an error. Without Supabase, the ledger and status routes return an error.

## API routes

| Route | What it does |
| --- | --- |
| `GET /api/plan` | Live data + What-If settings -> 72-hour plan |
| `POST /api/explain` | Plan -> AI explanation cards |
| `POST /api/report` | Public status -> plain-language report (English or Spanish) |
| `POST /api/ledger` | Approve a plan or log an override |
| `GET /api/ledger` | Latest entries, or a CSV with `?format=csv` |
| `GET /api/ledger/verify` | Recompute the hash chain |
| `GET /api/status` | Public badge and today's numbers |

## Not included (roadmap)

Real logins and roles, connecting to a real building control system (dispatch is simulated), real water meter data, aquifer well charts, and printable PDF reports.

## Team

Isa (backend lead), Emanuel (frontend), Brandon (ledger), Lonzo (engine).
