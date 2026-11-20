// Mock data for the UI and tests, PLAN.md section 13. All facility numbers are modeled.
// Plans are built by running the real engine on 72 synthetic hours, so every number is consistent.
// The weather is a mild Charlotte November (so the +30F heat wave preset lands at a realistic July-like 75 to 95F).
// Hour 0 is midnight Saturday 2026-11-21 local, so hour index 14 is 2 PM Saturday.
import { applyOverride, buildPlanHours, summarize } from "./engine";
import { wetBulbF } from "./model";
import type {
  CoolingMode,
  DroughtLevel,
  ExplainResult,
  ExplanationCard,
  GridStress,
  HourInput,
  HourPlan,
  LedgerEntry,
  Plan,
  PublicReport,
  PublicStatus,
  Scenario,
  SwitchPoint,
} from "./types";

const LOCATION = { county: "Mecklenburg County", fips: "37119", ba: "DUK", lat: 35.2271, lon: -80.8431 };
const GENERATED_AT = "2026-11-21T04:30:00.000Z";
const ACTOR = "Operator (demo)";
const fmt = (n: number) => n.toLocaleString("en-US");

// ---------- plans ----------

function syntheticHours(heatOffsetF: number, peakAfternoons: boolean): HourInput[] {
  return Array.from({ length: 72 }, (_, i) => {
    const hour = i % 24;
    const wave = Math.sin(((hour - 9) / 24) * 2 * Math.PI); // peaks at 3 PM
    const baseTempF = Math.round(55 + 10 * wave);
    const humidityPct = Math.round(65 - 18 * wave);
    const dryBulbF = baseTempF + heatOffsetF;

    // Double-hump daily load: a morning bump and a bigger evening bump.
    const morning = Math.exp(-((hour - 8) ** 2) / 18);
    const evening = Math.exp(-((hour - 18) ** 2) / 18);
    const gridDemandMW = Math.round(12_500 + 3_200 * morning + 4_200 * evening);
    const ratio = gridDemandMW / 18_000;
    let gridStress: GridStress = ratio >= 0.95 ? "PEAK" : ratio >= 0.85 ? "ELEVATED" : "NORMAL";
    if (peakAfternoons && hour >= 14 && hour <= 18) gridStress = "PEAK";

    return {
      time: `2026-11-${21 + Math.floor(i / 24)}T${String(hour).padStart(2, "0")}:00:00-05:00`,
      dryBulbF,
      humidityPct,
      wetBulbF: Math.round(wetBulbF(dryBulbF, humidityPct) * 10) / 10,
      gridDemandMW,
      gridStress,
    };
  });
}

function makePlan(scenario: Scenario, droughtLevel: DroughtLevel, hours: HourPlan[]): Plan {
  const { totals, dailyCapGal, switches } = summarize(hours, droughtLevel);
  return {
    generatedAt: GENERATED_AT,
    location: LOCATION,
    droughtLevel,
    scenario,
    sources: { noaa: "live", drought: "live", eia: "live" },
    hours,
    totals,
    dailyCapGal,
    switches,
  };
}

/** Normal November conditions, drought NONE. Mostly evaporative, so it has no switches. */
export const MOCK_PLAN: Plan = makePlan(
  { drought: "LIVE", heatOffsetF: 0, gridStress: "LIVE" },
  "NONE",
  buildPlanHours(syntheticHours(0, false), "NONE"),
);

/** The July heat wave preset: +30F, drought D1, grid PEAK on afternoons. Mostly dry, hybrid at peaks. */
export const MOCK_PLAN_D1: Plan = makePlan(
  { drought: "D1", heatOffsetF: 30, gridStress: "PEAK_AFTERNOONS" },
  "D1",
  buildPlanHours(syntheticHours(30, true), "D1"),
);

// ---------- explanation cards (for MOCK_PLAN_D1) ----------

const MODE_NAME: Record<CoolingMode, string> = { DRY: "dry cooling", HYBRID: "hybrid cooling", EVAPORATIVE: "evaporative cooling" };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function clock(time: string): string {
  const hour = Number(time.slice(11, 13));
  const [y, m, d] = time.slice(0, 10).split("-").map(Number);
  return `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"} ${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}`;
}

function explainSwitch(plan: Plan, s: SwitchPoint): ExplanationCard {
  const h = plan.hours[s.hourIndex];
  const water =
    s.galSavedNext6h >= 0
      ? `saves about ${fmt(s.galSavedNext6h)} modeled gallons`
      : `uses about ${fmt(-s.galSavedNext6h)} more modeled gallons`;
  const power =
    s.kWhAddedNext6h >= 0
      ? `adds about ${fmt(s.kWhAddedNext6h)} modeled kWh`
      : `saves about ${fmt(-s.kWhAddedNext6h)} modeled kWh`;

  const lead =
    s.reasonCode === "DROUGHT_AND_GRID_PEAK"
      ? `Drought level ${plan.droughtLevel} and a grid peak (${fmt(h.gridDemandMW)} MW) happen together, so cooling moves to hybrid as a compromise.`
      : s.reasonCode.startsWith("DROUGHT_")
        ? `The grid peak has passed, so cooling returns to dry mode to protect water during the ${plan.droughtLevel} drought.`
        : `Conditions changed, so cooling moves to ${MODE_NAME[s.toMode]}.`;

  const citations = [
    `Drought Monitor: ${plan.droughtLevel} Mecklenburg`,
    `NOAA wet-bulb ${h.wetBulbF}F`,
    `EIA DUK demand ${fmt(h.gridDemandMW)} MW`,
  ];
  return {
    hourIndex: s.hourIndex,
    title: `Switching to ${MODE_NAME[s.toMode]} at ${clock(s.time)}`,
    explanation: `${lead} Over the next 6 hours this ${water} and ${power}.`,
    citations,
  };
}

export const MOCK_EXPLAIN: ExplainResult = {
  headline: `Because of the ${MOCK_PLAN_D1.droughtLevel} drought, the plan uses dry cooling most of the next 72 hours and switches to hybrid during afternoon grid peaks, for about ${fmt(MOCK_PLAN_D1.totals.waterGal)} modeled gallons in total and ${fmt(MOCK_PLAN_D1.totals.first24hWaterGal)} in the first 24 hours, under the ${fmt(MOCK_PLAN_D1.dailyCapGal ?? 0)} gallon daily cap.`,
  cards: MOCK_PLAN_D1.switches.slice(0, 8).map((s) => explainSwitch(MOCK_PLAN_D1, s)),
  riskNote: `Dry cooling saves water but draws more electricity: the plan uses about ${fmt(MOCK_PLAN_D1.totals.coolingMWh)} modeled MWh of cooling power over 72 hours.`,
};

// ---------- ledger (newest first) ----------

const HASH_1 = "9f2c4e7a1b8d3056ae71c4d90f3b2e68d5a7c1049b6e3f82a0d4c7e915b3a6f8";
const HASH_2 = "3be81d57c0a49f26e5d8b7a31c6f04e92a5d78b3f1e60c4a9d27b85e3f10c6a4";
const HASH_3 = "c70a5e92f4b1d38a6e0c97b5d2f84a13e6b9c0d7a5f2381e4c6b0a97d3e85f12";
const GENESIS = "0".repeat(64);

function payloadOf(plan: Plan): LedgerEntry["payload"] {
  return {
    droughtLevel: plan.droughtLevel,
    dailyCapGal: plan.dailyCapGal,
    totals: plan.totals,
    hours: plan.hours.map(({ time, mode, waterGal, coolingKWh, overridden }) => ({
      time,
      mode,
      waterGal,
      coolingKWh,
      ...(overridden ? { overridden } : {}),
    })),
  };
}

// The operator overrides 2 PM Saturday to evaporative, then approves the adjusted plan.
const OVERRIDE_HOUR = 14;
const OVERRIDE_MODE: CoolingMode = "EVAPORATIVE";
const OVERRIDDEN_HOURS = applyOverride(MOCK_PLAN_D1.hours, OVERRIDE_HOUR, OVERRIDE_MODE);
const OVERRIDDEN_PLAN: Plan = makePlan(MOCK_PLAN_D1.scenario, "D1", OVERRIDDEN_HOURS);

export const MOCK_LEDGER: LedgerEntry[] = [
  {
    id: 3,
    created_at: "2026-11-21T04:25:00.000Z",
    kind: "PLAN_APPROVED",
    actor: ACTOR,
    reason: null,
    payload: payloadOf(OVERRIDDEN_PLAN),
    prev_hash: HASH_2,
    hash: HASH_3,
  },
  {
    id: 2,
    created_at: "2026-11-21T04:20:00.000Z",
    kind: "OVERRIDE",
    actor: ACTOR,
    reason: "Customer GPU training run needs extra cooling margin",
    payload: { ...payloadOf(OVERRIDDEN_PLAN), overrideHourIndex: OVERRIDE_HOUR, overrideMode: OVERRIDE_MODE },
    prev_hash: HASH_1,
    hash: HASH_2,
  },
  {
    id: 1,
    created_at: "2026-11-21T04:15:00.000Z",
    kind: "PLAN_APPROVED",
    actor: ACTOR,
    reason: null,
    payload: payloadOf(MOCK_PLAN_D1),
    prev_hash: GENESIS,
    hash: HASH_1,
  },
];

// ---------- public status and reports (from the latest approved plan) ----------

const first24 = OVERRIDDEN_PLAN.hours.slice(0, 24);

export const MOCK_STATUS: PublicStatus = {
  badge: "PROMISE_KEPT",
  currentMode: OVERRIDDEN_PLAN.hours[0].mode,
  droughtLevel: OVERRIDDEN_PLAN.droughtLevel,
  todayWaterGal: OVERRIDDEN_PLAN.totals.first24hWaterGal,
  dailyCapGal: OVERRIDDEN_PLAN.dailyCapGal,
  todayCoolingMWh: Math.round((first24.reduce((sum, h) => sum + h.coolingKWh, 0) / 1000) * 10) / 10,
  avgRatioGalPerKWh: OVERRIDDEN_PLAN.totals.avgRatioGalPerKWh,
  overridesToday: MOCK_LEDGER.filter((e) => e.kind === "OVERRIDE").length,
  lastApprovedAt: MOCK_LEDGER[0].created_at,
  latestEntryHash: MOCK_LEDGER[0].hash,
};

const water = fmt(MOCK_STATUS.todayWaterGal);
const cap = fmt(MOCK_STATUS.dailyCapGal ?? 0);
const mwh = fmt(MOCK_STATUS.todayCoolingMWh);
const ratio = String(MOCK_STATUS.avgRatioGalPerKWh);
const overrides = MOCK_STATUS.overridesToday;

export const MOCK_REPORT_EN: PublicReport = {
  title: "How the data center is cooling today",
  paragraphs: [
    `Mecklenburg County is in moderate drought (level ${MOCK_STATUS.droughtLevel}), so the data center is mostly using dry cooling. Dry cooling uses almost no water.`,
    `Under the drought rules, the facility may use up to ${cap} gallons of cooling water per day. Today's approved plan uses about ${water} gallons. That is under the limit, so the promise is kept.`,
    `Dry cooling has a tradeoff: it uses more electricity. Today's plan uses about ${mwh} megawatt-hours for cooling. The operator changed ${overrides} hour of the plan by hand and wrote down the reason. Every approval and change is saved in a public log that anyone can check.`,
    "These numbers are modeled for a simulated facility. They are not meter readings. Data comes from NOAA, the U.S. Drought Monitor and EIA grid data.",
  ],
  keyNumbers: [
    { label: "Water today", value: `${water} gal (modeled)` },
    { label: "Daily drought cap", value: `${cap} gal` },
    { label: "Cooling power today", value: `${mwh} MWh (modeled)` },
    { label: "Water per kWh", value: `${ratio} gal/kWh (modeled)` },
    { label: "Operator overrides today", value: String(overrides) },
  ],
};

export const MOCK_REPORT_ES: PublicReport = {
  title: "Cómo se está enfriando el centro de datos hoy",
  paragraphs: [
    `El condado de Mecklenburg está en sequía moderada (nivel ${MOCK_STATUS.droughtLevel}), por lo que el centro de datos usa sobre todo enfriamiento seco. El enfriamiento seco casi no usa agua.`,
    `Según las reglas de sequía, la instalación puede usar hasta ${cap} galones de agua de enfriamiento por día. El plan aprobado de hoy usa unos ${water} galones. Eso está por debajo del límite, así que la promesa se cumple.`,
    `El enfriamiento seco tiene una desventaja: usa más electricidad. El plan de hoy usa unos ${mwh} megavatios-hora para enfriar. El operador cambió ${overrides} hora del plan a mano y anotó el motivo. Cada aprobación y cada cambio se guarda en un registro público que cualquiera puede verificar.`,
    "Estas cifras son modeladas para una instalación simulada. No son lecturas de medidores. Los datos vienen de NOAA, el Monitor de Sequía de EE. UU. y los datos de la red eléctrica de la EIA.",
  ],
  keyNumbers: [
    { label: "Agua hoy", value: `${water} gal (modelado)` },
    { label: "Límite diario por sequía", value: `${cap} gal` },
    { label: "Energía de enfriamiento hoy", value: `${mwh} MWh (modelado)` },
    { label: "Agua por kWh", value: `${ratio} gal/kWh (modelado)` },
    { label: "Cambios del operador hoy", value: String(overrides) },
  ],
};
