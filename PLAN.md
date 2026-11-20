# Water Watch: Master Plan

BE Smart Hackathon 2026, Powering the AI Buildout challenge. Build time: about 2 hours, then polish and pitch.
Team: Isa (backend lead), Emanuel (frontend), Brandon (backend helper), Lonzo (backend helper).
**Repo:** https://github.com/Tobi3333A/gridpilot (local folder name: `gridpilot`). The product is called Water Watch; the repo name stays `gridpilot`.

Every teammate's Claude Code should read this file before doing anything. If something here is unclear, ask Isa before guessing.

## 0. Repo setup (everyone)

Repo owner adds Isa, Emanuel, Brandon and Lonzo as collaborators on GitHub (Settings, Collaborators). Each person accepts the email invite.

**Isa, first (PowerShell):**
```
cd $env:USERPROFILE\Desktop
git clone https://github.com/Tobi3333A/gridpilot.git
cd gridpilot
git checkout -b isa-backend
Move-Item $env:USERPROFILE\Downloads\PLAN.md .
Move-Item $env:USERPROFILE\Downloads\CLAUDE.md .
git add PLAN.md CLAUDE.md
git commit -m "Add master plan and Claude Code rules"
git push -u origin isa-backend
git checkout main
git pull origin main
git merge isa-backend
git push origin main
git checkout isa-backend
```
Check the downloaded files kept their exact names (no ".txt" or "(1)"). Then build the skeleton (section 13, Isa step 1) and push it to main.

**Everyone else, after Isa says the skeleton is on main:**
```
cd $env:USERPROFILE\Desktop
git clone https://github.com/Tobi3333A/gridpilot.git
cd gridpilot
pnpm install
git checkout -b <your-branch>
claude
```
Branches: `emanuel-frontend`, `lonzo-engine`, `brandon-ledger`.

**This repo uses pnpm, not npm.** Never run `npm install` here (it creates a second lockfile and breaks installs). If `pnpm` is not recognized, run `npm install -g pnpm` once, then reopen PowerShell. Use `pnpm dev` to run, `pnpm add <pkg>` to add packages (only Isa adds packages), `pnpm tsx <file>` to run scripts, `pnpm tsc --noEmit` to type check.

Keys: follow the keys steps in the team's hackathon-day procedure (`.env.local` in the `gridpilot` root, `.claude/settings.json` deny rule, `git status` check). Add `EIA_API_KEY` alongside the others.

---

## 1. The idea in one paragraph

Data centers cool their servers in one of two ways. Evaporative cooling uses a lot of water but less electricity. Dry cooling uses almost no water but more electricity. Today, operators flip between them by hand. In a drought, using water angers the town. During a grid peak, using extra electricity strains the grid. Water Watch pulls three free public data sources (NOAA weather forecast, U.S. Drought Monitor, EIA-930 grid demand) for Charlotte, plans the cooling mode for each of the next 72 hours, has AI explain every switch in plain English, lets the operator approve or override, and shows the town a public page with a "Promise Kept" badge and a tamper-proof log.

**Challenge:** Powering the AI Buildout. One bottleneck (cooling water vs. grid power), one buyer (the data center operator), one working tool.

**Buyer:** Haruto Takahashi, VP of Infrastructure (persona). He pays. Tariq Al-Mansoor has the same pain (proof it is a real market).
**Gatekeeper:** Sunita Deshmukh, Municipal Director of Water Resources. She approves the water permit. Her quote is our demo: "If an operator can't show me how they adjust cooling when the drought monitor turns orange, they aren't getting connected to our reservoir."

**Location:** Charlotte, NC. Mecklenburg County (FIPS 37119). Grid region: Duke Energy Carolinas (EIA respondent code `DUK`).

**Facility (synthetic, label it as modeled):** 120 MW of IT load, hybrid cooling (can run evaporative, dry, or a 50/50 hybrid).

## 2. The demo moment (build this first)

The operator screen shows a normal 72-hour plan, mostly evaporative cooling (blue). Because it is November and Charlotte is cool, we click the **July heat wave** preset (heat +30F, drought D1, grid peak on afternoons). The drought level becomes **D1 (moderate drought, orange on the real Drought Monitor map)**. The plan instantly re-plans: hours flip to dry cooling (orange), except a few grid-peak hours that become hybrid. AI cards explain each switch with real numbers. The operator clicks **Approve plan**. We switch to the public screen: the water counter drops under the drought cap, the badge shows green **Promise Kept**, and the new ledger entry appears with its hash and a "Ledger verified" check.

### Demo script (about 60 to 90 seconds)

1. Open the live Vercel link. Show the Operator view: live Charlotte weather, grid demand and drought status, with the 72-hour plan.
2. Point at one AI explanation card.
3. In the What-If panel, click **July heat wave**. A "Simulated" tag appears. Watch the plan flip.
4. Read one new AI card out loud.
5. Override one hour to show human control: pick a mode, type a reason (required).
6. Click **Approve plan**.
7. Switch to the Public view: badge, gallons today vs. drought cap, gal/kWh ratio.
8. Toggle **Español**. Click **Verify ledger**. Click **Download CSV**.

## 3. Features in scope

| # | Feature | Owner |
| --- | --- | --- |
| 1 | Live data: NOAA hourly forecast, Drought Monitor county level, EIA-930 grid demand | Isa |
| 2 | Water and power model (wet-bulb, gallons, kWh, gal/kWh ratio) | Lonzo |
| 3 | Decision engine: picks a mode per hour with simple public rules | Lonzo |
| 4 | Plan API combining live data + What-If overrides + engine | Isa |
| 5 | AI explanation cards for every switch, and a plain-language public report (English/Spanish) | Isa |
| 6 | Tamper-proof ledger (hash chain) for approvals and overrides, verify, CSV export | Brandon |
| 7 | Public status: badge, today's gallons vs. cap | Brandon |
| 8 | Operator screen: What-If panel, KPIs, 72-hour timeline, AI cards, approve, override | Emanuel |
| 9 | Public screen: badge, counters, chart, AI report with language toggle, ledger list, verify, CSV | Emanuel |

**Out of scope (say "roadmap" if asked):** real logins and roles, connecting to a real building control system (we simulate the dispatch), real water meter data, aquifer well charts, printable PDF, uptime and performance targets, switchgear and power delivery. Do not claim "permits in 90 days." That is a goal, not a result.

## 4. Tech stack

- **Next.js 16** (App Router, TypeScript), **React 19**, **Tailwind 4**, **pnpm**, deployed on **Vercel**. The repo already contains the starter app from `create-next-app`.
- Next.js 16 has breaking changes from older versions. Before writing Next.js code (pages, route handlers, config), Claude Code must read `AGENTS.md` and the matching guide in `node_modules/next/dist/docs/`.
- **Recharts** for charts.
- **Claude API** through `@anthropic-ai/sdk`, model `claude-sonnet-5-5`. Key stays on the server.
- **Supabase** for one table, `ledger`. No logins.
- Node's built-in `crypto` for SHA-256 hashes (no extra package).

### Environment variables

```
ANTHROPIC_API_KEY=sk-ant-...
EIA_API_KEY=...                         (free, register at eia.gov/opendata)
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

`ANTHROPIC_API_KEY` and `EIA_API_KEY` are server-only. Never prefix them with `NEXT_PUBLIC_`. Share keys privately, never in the repo.

## 5. Folder ownership (the most important section)

```
app/
  page.tsx                     Emanuel   Landing: two big buttons, Operator view and Public view
  operator/page.tsx            Emanuel   Operator screen
  public/page.tsx              Emanuel   Public screen
  layout.tsx, globals.css      Emanuel
  api/
    plan/route.ts              Isa       Live data + What-If + engine -> Plan
    explain/route.ts           Isa       Plan -> AI explanation cards
    report/route.ts            Isa       Status + plan -> plain-language public report (en/es)
    ledger/route.ts            Brandon   Approve / override (POST), list (GET), CSV (GET ?format=csv)
    ledger/verify/route.ts     Brandon   Recompute the hash chain, return ok or broken entry
    status/route.ts            Brandon   Public badge and today's numbers
components/                    Emanuel   All UI pieces
lib/
  types.ts                     Isa       Shared types (written FIRST, everyone imports)
  sources/noaa.ts              Isa       NOAA hourly forecast
  sources/drought.ts           Isa       Drought Monitor county level
  sources/eia.ts               Isa       EIA-930 demand and stress tier
  claude.ts, prompts.ts        Isa       Claude client and prompts
  model.ts                     Lonzo     Wet-bulb, gallons, kWh, ratio (pure functions)
  engine.ts                    Lonzo     Mode decision rules and buildPlanHours (pure functions)
  constants.ts                 Lonzo     Facility and price constants
  mock-data.ts                 Lonzo     Fake Plan, cards, status, ledger rows for the UI
app/demo-meter/page.tsx        Lonzo     Stretch goal 1: fake meter face for demo photos
app/api/meter-check/route.ts   Isa       Stretch goal 1: meter photo -> reading -> ledger
  supabase.ts                  Brandon   Supabase client
  ledger.ts                    Brandon   Hash chain helpers
supabase/schema.sql            Brandon   Table definition
scripts/check-engine.ts        Lonzo     Done check script
README.md                      Isa       Final cleanup at the end
```

If you need a change in a file you do not own, tell the owner. Do not edit it yourself.

## 6. Shared types (lib/types.ts, Isa writes this first)

```ts
export type CoolingMode = "EVAPORATIVE" | "DRY" | "HYBRID";
export type DroughtLevel = "NONE" | "D0" | "D1" | "D2" | "D3" | "D4";
export type GridStress = "NORMAL" | "ELEVATED" | "PEAK";
export type SourceStatus = "live" | "fallback";
export type Lang = "en" | "es";

export interface HourInput {
  time: string;            // ISO, start of the hour, local Charlotte time
  dryBulbF: number;        // air temperature, F
  humidityPct: number;     // relative humidity, 0-100
  wetBulbF: number;        // computed by lib/model.ts
  gridDemandMW: number;    // Duke Energy Carolinas demand (actual, forecast, or projected)
  gridStress: GridStress;
}

export interface HourPlan extends HourInput {
  mode: CoolingMode;
  reasonCode: string;        // short rule code, e.g. "DROUGHT_D1", "GRID_PEAK", "HUMID", "DEFAULT_EVAP"
  waterGal: number;          // modeled cooling water this hour
  coolingKWh: number;        // modeled cooling electricity this hour
  ratioGalPerKWh: number;    // gallons of water per kWh of electricity saved by evaporative vs dry (this hour)
  costUSD: number;           // water + electricity cost this hour
  overridden?: boolean;      // true if the operator changed this hour
}

export interface Scenario {
  drought: DroughtLevel | "LIVE";
  heatOffsetF: number;               // 0 to 30, added to every hour's air temperature
  gridStress: GridStress | "LIVE" | "PEAK_AFTERNOONS"; // PEAK_AFTERNOONS = PEAK from 2 PM to 7 PM local, live elsewhere
}

export interface Plan {
  generatedAt: string;
  location: { county: string; fips: string; ba: string; lat: number; lon: number };
  droughtLevel: DroughtLevel;          // level actually used (live or What-If)
  scenario: Scenario;
  sources: { noaa: SourceStatus; drought: SourceStatus; eia: SourceStatus };
  hours: HourPlan[];                   // 72 entries
  totals: {
    waterGal: number;
    coolingMWh: number;
    costUSD: number;
    avgRatioGalPerKWh: number;
    first24hWaterGal: number;
  };
  dailyCapGal: number | null;          // drought water cap, null when no drought
  switches: SwitchPoint[];
}

export interface SwitchPoint {
  hourIndex: number;
  time: string;
  fromMode: CoolingMode;
  toMode: CoolingMode;
  reasonCode: string;
  galSavedNext6h: number;    // positive = water saved vs. staying in fromMode for the next 6 hours
  kWhAddedNext6h: number;    // positive = extra electricity vs. staying in fromMode
  costDeltaUSD: number;      // positive = more expensive
}

export interface ExplanationCard {
  hourIndex: number;
  title: string;          // "Switching to dry cooling at 2 PM Saturday"
  explanation: string;    // 1 to 2 plain-English sentences, numbers only from the Plan
  citations: string[];    // e.g. ["Drought Monitor: D1 Mecklenburg", "NOAA wet-bulb 66F", "EIA DUK demand 17,900 MW"]
}

export interface ExplainResult {
  headline: string;        // one sentence summary of the 72-hour plan
  cards: ExplanationCard[];
  riskNote: string;        // one sentence about the tradeoff, e.g. extra grid load
}

export type LedgerKind = "PLAN_APPROVED" | "OVERRIDE" | "METER_CHECK"; // METER_CHECK is stretch goal 1

export interface LedgerEntry {
  id: number;
  created_at: string;
  kind: LedgerKind;
  actor: string;                   // "Operator (demo)"
  reason: string | null;           // required for OVERRIDE
  payload: {
    droughtLevel: DroughtLevel;
    dailyCapGal: number | null;
    totals: Plan["totals"];
    hours: Pick<HourPlan, "time" | "mode" | "waterGal" | "coolingKWh" | "overridden">[];
    overrideHourIndex?: number;
    overrideMode?: CoolingMode;
  };
  prev_hash: string;
  hash: string;
}

export type BadgeState = "PROMISE_KEPT" | "VARIANCE_UNDER_REVIEW" | "NO_PLAN";

export interface PublicStatus {
  badge: BadgeState;
  currentMode: CoolingMode | null;
  droughtLevel: DroughtLevel | null;
  todayWaterGal: number;         // first 24 hours of the latest approved plan
  dailyCapGal: number | null;
  todayCoolingMWh: number;
  avgRatioGalPerKWh: number;
  overridesToday: number;
  lastApprovedAt: string | null;
  latestEntryHash: string | null;
}

export interface PublicReport {
  title: string;
  paragraphs: string[];          // 2 to 4 short paragraphs, 8th-grade reading level
  keyNumbers: { label: string; value: string }[];
}
```

## 7. The model and rules (Lonzo, lib/model.ts, lib/engine.ts, lib/constants.ts)

All numbers are modeled and labeled "modeled" in the UI. Starting constants (in `lib/constants.ts`):

```ts
export const IT_LOAD_KW = 120_000;            // 120 MW
export const WATER_PRICE_PER_GAL = 0.008;     // $8 per 1,000 gallons
export const POWER_PRICE = { NORMAL: 0.08, ELEVATED: 0.15, PEAK: 0.30 }; // $ per kWh
export const DRY_WATER_L_PER_KWH = 0.02;      // dry cooling uses almost no water
export const EVAP_POWER_SAVINGS = 0.15;       // evaporative saves 15% of dry cooling power
export const DAILY_CAP_GAL = { NONE: null, D0: null, D1: 500_000, D2: 300_000, D3: 150_000, D4: 150_000 };
```

### Formulas (lib/model.ts)

```ts
// Stull (2011) wet-bulb formula. Convert F to C first, compute, convert back to F.
// Tw = T*atan(0.151977*sqrt(RH+8.313659)) + atan(T+RH) - atan(RH-1.676331)
//      + 0.00391838*RH^1.5*atan(0.023101*RH) - 4.686035      (T in C, RH in %)
export function wetBulbF(dryBulbF: number, humidityPct: number): number;

// Dry cooling electricity as a fraction of IT load: 0.10 at 55F or below, rising linearly to 0.25 at 95F, capped at 0.25.
export function dryCoolingFraction(dryBulbF: number): number;

// Evaporative water use in liters per kWh of IT energy: 0.5 at 55F or below, rising linearly to 2.0 at 95F, capped at 2.0.
export function evapWueLPerKWh(dryBulbF: number): number;

// For one hour, returns water (gallons) and cooling electricity (kWh) for a mode.
//  DRY:          coolingKWh = IT_LOAD_KW * dryCoolingFraction(T)
//                waterGal   = IT_LOAD_KW * DRY_WATER_L_PER_KWH / 3.785
//  EVAPORATIVE:  savings = EVAP_POWER_SAVINGS, but halved if wetBulbF > 75 (humid air evaporates poorly)
//                coolingKWh = dryKWh * (1 - savings)
//                waterGal   = IT_LOAD_KW * evapWueLPerKWh(T) / 3.785
//  HYBRID:       average of DRY and EVAPORATIVE
export function hourUsage(mode: CoolingMode, dryBulbF: number, wetBulbF: number): { waterGal: number; coolingKWh: number };

// (evap water - dry water) / (dry kWh - evap kWh). Return 0 if the denominator is 0.
export function ratioGalPerKWh(dryBulbF: number, wetBulbF: number): number;
```

Sanity check: at 90F and 50% humidity the ratio should land between 8 and 56 gal/kWh (the published range, see research doc). If not, adjust constants and tell Isa.

### Decision rules (lib/engine.ts), checked in this order

1. Drought D1 or worse AND grid PEAK -> `HYBRID`, reason `DROUGHT_AND_GRID_PEAK` (a variance, explained by AI).
2. Drought D1 or worse -> `DRY`, reason `DROUGHT_<level>`.
3. Grid PEAK or ELEVATED -> `EVAPORATIVE`, reason `GRID_<level>` (save electricity when the grid needs it).
4. Wet-bulb above 75F -> `HYBRID`, reason `HUMID` (evaporative works poorly).
5. Otherwise -> `EVAPORATIVE`, reason `DEFAULT_EVAP`.

```ts
export function decideMode(input: HourInput, drought: DroughtLevel): { mode: CoolingMode; reasonCode: string };
export function buildPlanHours(inputs: HourInput[], drought: DroughtLevel): HourPlan[];  // fills usage, ratio, cost
export function applyOverride(hours: HourPlan[], hourIndex: number, mode: CoolingMode): HourPlan[]; // recompute that hour, overridden = true
export function summarize(hours: HourPlan[], drought: DroughtLevel): { totals: Plan["totals"]; dailyCapGal: number | null; switches: SwitchPoint[] };
```

`switches` lists every hour where the mode differs from the previous hour, with deltas over the next 6 hours compared to staying in the old mode.

## 8. Live data (Isa, lib/sources/*)

Each source function returns data plus `status: "live" | "fallback"`. On any error, timeout (8 seconds) or bad data, return Lonzo's mock data with `fallback`. Never crash the plan. Cache results in memory for 15 minutes.

- **NOAA** (`noaa.ts`): `GET https://api.weather.gov/points/35.2271,-80.8431`, read `properties.forecastHourly`, fetch it, take the first 72 periods: `temperature` (F), `relativeHumidity.value`. Header required: `User-Agent: (WaterWatch hackathon, <team email>)`. No key.
- **Drought Monitor** (`drought.ts`): Mecklenburg County, FIPS 37119, latest weekly map. Use the USDM REST data services (docs: droughtmonitor.unl.edu/DmData/DataDownload/WebServiceInfo.aspx), county statistics by area percent, request JSON. Rule: drought level = highest category (D0 to D4) that covers at least 30% of the county, otherwise `NONE`. Check the docs for the exact URL and response shape before coding. No key.
- **EIA-930** (`eia.ts`): `GET https://api.eia.gov/v2/electricity/rto/region-data/data/?api_key=$EIA_API_KEY&frequency=hourly&data[0]=value&facets[respondent][]=DUK&facets[type][]=D&facets[type][]=DF&sort[0][column]=period&sort[0][direction]=desc&length=500`. `D` = demand, `DF` = day-ahead forecast. EIA data lags several hours, so for each of the next 72 hours use the `DF` value if it exists, otherwise the average of the same hour on the last 3 days of `D`. Stress tier = projected demand / max demand of the last 7 days: 0.95 or more = `PEAK`, 0.85 or more = `ELEVATED`, else `NORMAL`.

### When a feed is down

If any source is `fallback`, the plan still renders, the Operator screen shows a yellow banner ("NOAA feed unavailable: showing backup data, holding last approved plan"), and the Approve button is disabled. The public page keeps showing the last approved plan. (Decision: keep the last approved plan, do not force dry cooling.)

## 9. API contracts

All routes take and return JSON. On failure, `{ "error": "message" }` with 400 or 500.

### GET /api/plan?drought=LIVE&heat=0&grid=LIVE (Isa)
Query params match `Scenario` (`drought`: LIVE, NONE, D0 to D4; `heat`: 0 to 30; `grid`: LIVE, NORMAL, ELEVATED, PEAK, PEAK_AFTERNOONS).
Steps: fetch the three sources, build 72 `HourInput` (add `heat` to temperature, recompute wet-bulb, apply grid override; for PEAK_AFTERNOONS set PEAK only for hours 14:00 to 18:59 local), pick drought level (What-If or live), `buildPlanHours`, `summarize`.
Response: `Plan`.

### POST /api/plan/override is NOT needed
Overrides are applied in the browser with Lonzo's `applyOverride` (import it in the client component), then saved through the ledger.

### POST /api/explain (Isa)
Request: `{ "plan": Plan }`. Response: `ExplainResult`.
Prompt rules: only use numbers present in the Plan (never invent numbers), cite the data source for each card, plain English, 1 to 2 sentences per card, at most 8 cards (pick the most important switches), say "modeled" when giving gallons. Return JSON only; retry once if parsing fails.

### POST /api/report (Isa)
Request: `{ "status": PublicStatus, "lang": "en" | "es" }`. Response: `PublicReport`.
Prompt rules: 8th-grade reading level, explain the drought cap and whether it was met, mention overrides and their reasons if any, honest about tradeoffs (extra electricity used to save water), numbers only from the input, write fully in Spanish when `lang` is `es`.

### POST /api/ledger (Brandon)
Approve:
```json
{ "kind": "PLAN_APPROVED", "actor": "Operator (demo)", "plan": { "...Plan..." } }
```
Override:
```json
{ "kind": "OVERRIDE", "actor": "Operator (demo)", "reason": "Customer GPU training run needs extra cooling margin", "plan": { "...Plan after applyOverride..." }, "overrideHourIndex": 14, "overrideMode": "EVAPORATIVE" }
```
`reason` is required for OVERRIDE (400 if missing or under 10 characters). The route builds `payload` from the plan, gets the latest entry's hash (or 64 zeros if none), computes the new hash, inserts. Response: the new `LedgerEntry`.

### GET /api/ledger (Brandon)
Response: `{ "entries": LedgerEntry[] }`, newest first, 20 max.
`GET /api/ledger?format=csv` returns a CSV download: id, created_at, kind, actor, reason, droughtLevel, first24hWaterGal, dailyCapGal, hash.

### GET /api/ledger/verify (Brandon)
Recomputes every hash oldest to newest. Response: `{ "ok": true, "count": 12 }` or `{ "ok": false, "brokenAtId": 7 }`.

### GET /api/status (Brandon)
Uses the latest `PLAN_APPROVED` or `OVERRIDE` entry. Response: `PublicStatus`.
Badge: no entries -> `NO_PLAN`. If `dailyCapGal` is null or `todayWaterGal <= dailyCapGal` -> `PROMISE_KEPT`. Otherwise -> `VARIANCE_UNDER_REVIEW`.

## 10. Hash chain (Brandon, lib/ledger.ts)

```ts
import { createHash } from "crypto";
export function computeHash(prevHash: string, kind: string, actor: string, reason: string | null, payloadText: string, createdAt: string): string {
  // sha256 hex of prevHash + "|" + kind + "|" + actor + "|" + (reason ?? "") + "|" + payloadText + "|" + createdAt
}
export const GENESIS_HASH = "0".repeat(64);
```
Set `created_at` in the route (not by the database default) so the exact same string is hashed and stored. Each entry's `prev_hash` is the previous entry's `hash`. Changing any old row breaks every hash after it. That is the "tamper-proof" demo.

## 11. Database (supabase/schema.sql, Brandon)

```sql
create table ledger (
  id bigint generated always as identity primary key,
  created_at text not null,
  kind text not null,
  actor text not null,
  reason text,
  payload jsonb not null,
  payload_text text not null,   -- exact JSON string that was hashed
  prev_hash text not null,
  hash text not null
);

alter table ledger enable row level security;
-- Hackathon only: anyone can add and read. No updates or deletes allowed.
create policy "anon insert" on ledger for insert to anon with check (true);
create policy "anon select" on ledger for select to anon using (true);
grant select, insert on ledger to anon;
grant usage on sequence ledger_id_seq to anon;
```

Why `payload_text`: jsonb can reorder keys, which would break hashes. The route hashes `payload_text` (the exact `JSON.stringify` string) and stores both. Verify always re-hashes `payload_text`, never the jsonb column.

## 12. Screens (Emanuel)

Design: clean, dark or light, high contrast. Colors: evaporative = blue, dry = orange, hybrid = purple, Promise Kept = green, variance = amber. Every modeled number has a small "modeled" label. Big readable numbers.

**Landing (`app/page.tsx`)**: "Water Watch" title, tagline "Cooling the AI buildout without draining the town.", two big buttons: Operator view, Public view.

**Operator (`app/operator/page.tsx`)**
- Header: "Charlotte, NC · Duke Energy Carolinas · Mecklenburg County", live status dots for NOAA, Drought Monitor, EIA (green live, yellow fallback). Yellow banner if any fallback.
- **What-If panel**: a big **July heat wave** preset button (sets heat +30F, drought D1, grid PEAK_AFTERNOONS), Drought dropdown (Live, None, D0 to D4, with D1 labeled "D1 Moderate (orange)"), Heat slider (+0 to +30 F), Grid dropdown (Live, Normal, Elevated, Peak, Peak afternoons), Reset to live button. Changing any value re-fetches `/api/plan`. Whenever any value is not Live/0, show a clear amber **Simulated** tag next to the header so nobody mistakes it for real conditions.
- **KPI row**: 72-hour water (gallons), cooling MWh, cost, average gal/kWh, today's water vs. drought cap (if any).
- **72-hour timeline** (Recharts): colored mode band per hour, water gallons line, temperature line, grid stress shading for PEAK hours. Clicking an hour opens the override box.
- **AI cards** (from `/api/explain`, loading skeleton while waiting): headline at top, then cards, then the risk note.
- **Override box**: choose a mode, required reason text (10+ characters), Save override -> `applyOverride` -> `POST /api/ledger` kind OVERRIDE -> toast "Override logged for the town".
- **Approve plan** button -> `POST /api/ledger` kind PLAN_APPROVED -> toast "Plan approved and published" with the short hash (first 10 characters).

**Public (`app/public/page.tsx`)**
- Big badge: green "Promise Kept" / amber "Variance Under Review" / gray "No plan yet".
- Counters: gallons today vs. drought cap (progress bar), current cooling mode, gal/kWh, cooling MWh today, overrides today.
- Chart of the approved plan's water use for 72 hours.
- AI report from `/api/report`, with an **English / Español** toggle (all fixed labels on this page also have a Spanish version in a small dictionary).
- Ledger list (latest 10): time, kind, reason, short hash. **Verify ledger** button (shows "Ledger verified: 12 entries, untampered" or a red warning). **Download CSV** button.
- Footer: "Data: NOAA, U.S. Drought Monitor, EIA-930. Facility numbers are modeled for this demo."
- Auto-refresh status every 10 seconds.

Until real routes work, use `lib/mock-data.ts`. If Lonzo hasn't pushed it yet, make a temporary local copy and delete it after his is merged.

## 13. Tasks by person

### Isa (backend lead), branch `isa-backend`
1. Skeleton. The repo already has a working Next.js 16 starter (pnpm, Tailwind 4, `@/*` import alias), so do NOT run `create-next-app`. Instead: `pnpm install`; `pnpm add @anthropic-ai/sdk @supabase/supabase-js recharts`; `pnpm add -D tsx`. In `next.config.ts`, remove `cacheComponents: true` and `partialPrefetching: true` (they change how data fetching and route handlers cache, which we don't want to debug today; keep the turbopack Tailwind rule), unless the Next docs in `node_modules/next/dist/docs/` say they are required. Replace the starter `app/page.tsx` with a placeholder, set the title in `app/layout.tsx` to "Water Watch", write `lib/types.ts`, create the empty folders and placeholder files from section 5, confirm `pnpm dev` and `pnpm tsc --noEmit` work, and push to main. **Everyone waits for this. Do it in the first 10 to 15 minutes.**
2. `lib/sources/noaa.ts`, `drought.ts`, `eia.ts` with fallback to mock data.
3. `app/api/plan/route.ts` (use Lonzo's engine; until merged, return `MOCK_PLAN`).
4. `lib/claude.ts`, `lib/prompts.ts`, `app/api/explain/route.ts`, `app/api/report/route.ts`.
5. Review and merge Lonzo's and Brandon's pull requests.
6. Deploy to Vercel with all four env variables. README at the end.

### Emanuel (frontend), branch `emanuel-frontend`
1. Landing page.
2. Operator screen with mock data: What-If panel, KPI row, timeline chart, AI cards, override box, Approve button.
3. Public screen with mock data: badge, counters, chart, report with language toggle, ledger list, verify, CSV.
4. Swap mocks for real API calls once routes are merged.
5. Polish for a projector: big text, clear colors, smooth loading states.

### Lonzo (backend helper), branch `lonzo-engine`
Pure TypeScript, no network, nothing can break.
1. **`lib/mock-data.ts` first, push within 20 minutes**: `MOCK_PLAN` (72 realistic hours, a few switches, drought NONE), `MOCK_PLAN_D1` (same weather, drought D1), `MOCK_EXPLAIN`, `MOCK_STATUS`, `MOCK_LEDGER` (3 entries), `MOCK_REPORT_EN`, `MOCK_REPORT_ES`.
2. `lib/constants.ts`.
3. `lib/model.ts` (section 7 formulas).
4. `lib/engine.ts` (section 7 rules).
5. `scripts/check-engine.ts`.
6. If done early: stretch goal 1 prep, `app/demo-meter/page.tsx` (section 17). This is the one page Lonzo owns outside `lib/`.

**Done check:** `pnpm tsx scripts/check-engine.ts` prints: wet-bulb for 90F and 50% (should be about 75F), the ratio at 90F/50% (should be between 8 and 56), and for the same 72 fake hours, the plan with drought NONE vs. D1 (D1 must have far less water and mostly DRY hours). Then `pnpm tsc --noEmit` shows no errors.

### Brandon (backend helper), branch `brandon-ledger`
Self-contained. The app still works without it until the end.
1. Supabase test project, run `supabase/schema.sql` (with the `payload_text` column from section 11).
2. `lib/supabase.ts`, `lib/ledger.ts`.
3. `app/api/ledger/route.ts` (POST, GET, GET csv), `app/api/ledger/verify/route.ts`, `app/api/status/route.ts`.

**Done check:** with `pnpm dev` running, POST two approvals and one override (use `MOCK_PLAN` from Lonzo's file or a small fake plan), then `curl http://localhost:3000/api/ledger/verify` returns `ok: true` with count 3. Then in the Supabase table editor, change one character in an old row's `reason`, run verify again, and it must return `ok: false` with that row's id. Change it back. `curl http://localhost:3000/api/status` returns a `PublicStatus`.

## 14. Timeline (about 2 hours of building)

| Time | What happens |
| --- | --- |
| 0:00 to 0:15 | Isa pushes skeleton and `lib/types.ts`. Others pull main and make branches. Someone registers the free EIA API key. |
| 0:15 to 0:35 | Lonzo pushes `mock-data.ts`. Emanuel builds UI on mocks. |
| 0:15 to 1:20 | Everyone builds in parallel. |
| 1:20 to 1:40 | Merge in this order: Lonzo, Brandon, Isa, Emanuel. Swap mocks for real routes. |
| 1:40 to 2:00 | Deploy to Vercel, run the demo script end to end, fix bugs. **Feature freeze.** |
| After | Polish, backup demo video, 8-slide deck, one-page business summary, AI tools list, rehearse pitch 3 times. |

## 15. Git rules

- Never work on main. `git checkout -b <your-branch>` first.
- Pull main often: tell Claude "merge main into my branch."
- When a piece works: "commit and push my changes," then open a pull request.
- Isa reviews and merges.
- Never commit `.env.local` or any key.
- `AGENTS.md` is tracked in this repo and `pnpm dev` may rewrite it. It is fine to commit changes to it. Do not commit `.claude/` or any `.env*` file.
- Only Isa adds packages (`pnpm add`), so `package.json` and `pnpm-lock.yaml` don't conflict. If you need a package, ask Isa.

## 16. Copy-paste starting prompts

**Isa**
```
Read PLAN.md and CLAUDE.md. I am Isa, the backend lead. We are in the gridpilot repo on branch isa-backend. First, read AGENTS.md, then do the skeleton exactly as section 13 Isa step 1 describes (the Next.js 16 starter is already in the repo, do not run create-next-app, use pnpm), install the packages, write lib/types.ts exactly as PLAN.md section 6, and create the empty folders and placeholder files from section 5. Stop and tell me when the skeleton runs so I can push it to main before you continue. Then build lib/sources/noaa.ts, drought.ts, eia.ts with fallbacks, app/api/plan/route.ts, lib/claude.ts, lib/prompts.ts, app/api/explain/route.ts and app/api/report/route.ts. Only edit the files PLAN.md assigns to Isa.
```

**Emanuel**
```
Read PLAN.md and CLAUDE.md. I am Emanuel, the frontend owner. Build the landing page, the Operator screen and the Public screen from section 12 using mock data from lib/mock-data.ts until the real APIs are merged. Use Recharts for charts. Only edit app/page.tsx, app/operator/, app/public/, app/layout.tsx, app/globals.css and components/.
```

**Lonzo**
```
Read PLAN.md and CLAUDE.md. I am Lonzo. I am new to this, so explain each step simply. My tasks are in section 13 under Lonzo: lib/mock-data.ts first, then lib/constants.ts, lib/model.ts, lib/engine.ts and scripts/check-engine.ts, following the formulas and rules in section 7 exactly. Only edit those files. When done, help me run the done check.
```

**Brandon**
```
Read PLAN.md and CLAUDE.md. I am Brandon. I am new to this, so explain each step simply. My tasks are in section 13 under Brandon: supabase/schema.sql, lib/supabase.ts, lib/ledger.ts, app/api/ledger/route.ts, app/api/ledger/verify/route.ts and app/api/status/route.ts, following sections 9, 10 and 11. Only edit those files. When done, help me run the done check, including the tamper test.
```

## 17. Stretch goals (only if everything above works)

**Hard rule: start stretch goal 1 only if the core demo works end to end by about 1:45 into the build. Otherwise skip it.**

### Stretch goal 1: Inspector meter check (computer vision)

Story: the town does not just trust the operator's numbers. Sunita's inspector photographs the facility's cooling water meter, Claude reads the number from the photo, and the app compares it with what the operator reported. Match = "Independently verified." Mismatch = badge flips to "Variance Under Review."

- **Lonzo (prep, can start any time, no dependencies):** `app/demo-meter/page.tsx`, a realistic-looking digital water meter face (big digits, "GALLONS TODAY", a fake serial number, "Cooling Tower Makeup Water") that shows the number from the URL, e.g. `/demo-meter?gal=184250`. Open it on a phone or second screen and photograph it with the laptop camera to make demo photos: one matching the current `todayWaterGal`, one 30% higher.
- **Isa:** `app/api/meter-check/route.ts`. Request `{ "image": "<base64>", "mediaType": "image/jpeg" }`. Claude vision reads the meter and returns JSON `{ "isMeter": boolean, "readingGal": number | null, "confidence": "high" | "medium" | "low" }`. The route gets `todayWaterGal` from `/api/status` logic (import Brandon's helper or call the route), computes `diffPct`, sets `match = diffPct <= 5`, then saves a ledger entry through Brandon's insert helper with kind `METER_CHECK`, reason `"Inspector photo: read X gal, reported Y gal (Z% diff)"`. Response: `{ "isMeter": true, "readingGal": 184250, "reportedGal": 183900, "diffPct": 0.2, "match": true, "entryHash": "..." }`. If `isMeter` is false, return it without saving.
- **Brandon:** allow kind `METER_CHECK` in the ledger (payload can be `{ readingGal, reportedGal, diffPct, match }`), export a small `insertLedgerEntry()` helper from `lib/ledger.ts` that Isa can call, and in `/api/status`: if the latest METER_CHECK has `match: false`, badge = `VARIANCE_UNDER_REVIEW`; add `lastMeterCheck: { match: boolean; at: string } | null` to the status response.
- **Emanuel:** on the Public page, an **Inspector meter check** card with a "Take or upload meter photo" button (`<input type="file" accept="image/*" capture="environment">`, resize to about 1024 px, base64), a loading state ("Reading the meter..."), and the result: green "Independently verified: meter 184,250 gal vs. reported 183,900 gal" or amber "Mismatch: 30% above reported, under review." Show a small "Verified by inspector" check next to the badge when the latest check matched.
- **Demo line:** "The town doesn't have to take our word for it." Snap the matching photo (green), then the mismatched one (badge turns amber).

### Other stretch goals

1. Printable one-page monthly summary (English/Spanish) using the browser print dialog.
2. "Ask Water Watch" box on the Operator screen for what-if questions in plain English.
3. Carbon estimate per hour from EIA-930 emissions data.
4. Synthetic aquifer level chart on the Public page.

## 18. Definition of done

- Live Vercel link works on a laptop and a phone.
- Operator screen shows real Charlotte weather, drought level and Duke Energy Carolinas demand (or a clear fallback banner).
- Setting What-If drought to D1 flips the plan to mostly dry cooling with AI cards citing real numbers.
- An override requires a reason and appears in the ledger.
- Approving updates the Public page badge and counters.
- Verify ledger returns ok, and the tamper test fails as expected.
- Español toggle works on the Public page.
- README explains the app, the data sources, and that facility numbers are modeled.

## 19. Pitch notes (5 minutes)

1. Problem (45s): 17 billion gallons of direct data center water use in 2023, possibly 2 to 4 times that by 2028. Towns are blocking projects over water. Operators toggle cooling by hand.
2. People (30s): Haruto pays, Sunita approves, both personas quoted. 3 of 3 personas named this problem.
3. Live demo (2 min): the script in section 2.
4. Business (45s): operator pays a monthly subscription per facility; value = avoided permit delays, avoided water penalties, lower peak power costs. Towns get the public page free.
5. Integrity (30s): human approves every switch, numbers come only from data, tamper-proof ledger, honest about the electricity tradeoff, Spanish access.
6. Next (15s): real meter integration, aquifer data, printable town hall reports, more counties.
