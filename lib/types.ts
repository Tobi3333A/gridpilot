// Shared types. Owner: Isa. Source of truth: PLAN.md section 6. Do not change without the whole team agreeing.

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
