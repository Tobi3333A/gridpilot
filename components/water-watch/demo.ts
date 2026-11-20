import type { CoolingMode, DroughtLevel, ExplainResult, GridStress, HourInput, HourPlan, Plan, Scenario, SwitchPoint } from "@/lib/types";
import { localTime, modeNames, number } from "./site";

export const baseline: Scenario = { drought: "LIVE", heatOffsetF: 0, gridStress: "LIVE" };
export const julyHeat: Scenario = { drought: "D1", heatOffsetF: 30, gridStress: "PEAK_AFTERNOONS" };
export const droughtLevels: DroughtLevel[] = ["NONE", "D0", "D1", "D2", "D3", "D4"];
export const droughtNames: Record<DroughtLevel, string> = {
  NONE: "None", D0: "D0 Abnormally dry", D1: "D1 Moderate drought", D2: "D2 Severe drought",
  D3: "D3 Extreme drought", D4: "D4 Exceptional drought",
};
export const gridNames: Record<Scenario["gridStress"], string> = {
  LIVE: "Live", NORMAL: "Normal", ELEVATED: "Elevated", PEAK: "Peak", PEAK_AFTERNOONS: "Peak afternoons",
};
const cap: Record<DroughtLevel, number | null> = { NONE: null, D0: null, D1: 500_000, D2: 300_000, D3: 150_000, D4: 150_000 };
const electricityPrice: Record<GridStress, number> = { NORMAL: 0.08, ELEVATED: 0.15, PEAK: 0.30 };
const itKW = 120_000;
const snapshotTime = "2026-11-20T12:00:00.000Z";
const oneHour = 60 * 60 * 1000;

export function isSimulation(scenario: Scenario) {
  return scenario.drought !== "LIVE" || scenario.gridStress !== "LIVE" || scenario.heatOffsetF !== 0;
}

export function scenarioKey(scenario: Scenario) {
  return new URLSearchParams({ drought: scenario.drought, heat: String(scenario.heatOffsetF), grid: scenario.gridStress }).toString();
}

function wetBulb(temperature: number, humidity: number) {
  const celsius = (temperature - 32) * 5 / 9;
  const wetCelsius = celsius * Math.atan(0.151977 * Math.sqrt(humidity + 8.313659))
    + Math.atan(celsius + humidity) - Math.atan(humidity - 1.676331)
    + 0.00391838 * humidity ** 1.5 * Math.atan(0.023101 * humidity) - 4.686035;
  return wetCelsius * 9 / 5 + 32;
}

function usage(input: Pick<HourInput, "dryBulbF" | "wetBulbF" | "gridStress">, mode: CoolingMode) {
  const heat = Math.max(0, Math.min(1, (input.dryBulbF - 55) / 40));
  const dryWater = itKW * 0.02 / 3.785;
  const evaporativeWater = itKW * (0.5 + heat * 1.5) / 3.785;
  const dryPower = itKW * (0.10 + heat * 0.15);
  const evaporativePower = dryPower * (input.wetBulbF > 75 ? 0.925 : 0.85);
  const waterShare = mode === "EVAPORATIVE" ? 1 : mode === "HYBRID" ? 0.5 : 0;
  const waterGal = dryWater + (evaporativeWater - dryWater) * waterShare;
  const coolingKWh = dryPower + (evaporativePower - dryPower) * waterShare;
  return {
    waterGal, coolingKWh,
    ratioGalPerKWh: (evaporativeWater - dryWater) / (dryPower - evaporativePower),
    costUSD: waterGal * 0.008 + coolingKWh * electricityPrice[input.gridStress],
  };
}

export function comparisonHour(mode: CoolingMode) {
  return usage({ dryBulbF: 90, wetBulbF: wetBulb(90, 50), gridStress: "NORMAL" }, mode);
}

function decision(input: HourInput, drought: DroughtLevel): Pick<HourPlan, "mode" | "reasonCode"> {
  const hasCap = cap[drought] !== null;
  if (hasCap && input.gridStress === "PEAK") return { mode: "HYBRID", reasonCode: "DROUGHT_AND_GRID_PEAK" };
  if (hasCap) return { mode: "DRY", reasonCode: `DROUGHT_${drought}` };
  if (input.gridStress !== "NORMAL") return { mode: "EVAPORATIVE", reasonCode: `GRID_${input.gridStress}` };
  if (input.wetBulbF > 75) return { mode: "HYBRID", reasonCode: "HUMID" };
  return { mode: "EVAPORATIVE", reasonCode: "DEFAULT_EVAP" };
}

function summarize(plan: Pick<Plan, "hours">) {
  const { hours } = plan;
  const totals = { waterGal: 0, coolingMWh: 0, costUSD: 0, avgRatioGalPerKWh: 0, first24hWaterGal: 0 };
  const switches: SwitchPoint[] = [];
  hours.forEach((hour, index) => {
    totals.waterGal += hour.waterGal;
    totals.coolingMWh += hour.coolingKWh / 1000;
    totals.costUSD += hour.costUSD;
    totals.avgRatioGalPerKWh += hour.ratioGalPerKWh / hours.length;
    if (index < 24) totals.first24hWaterGal += hour.waterGal;
    const previous = hours[index - 1];
    if (!previous || previous.mode === hour.mode) return;
    const change = {
      hourIndex: index, time: hour.time, fromMode: previous.mode, toMode: hour.mode, reasonCode: hour.reasonCode,
      galSavedNext6h: 0, kWhAddedNext6h: 0, costDeltaUSD: 0,
    };
    for (const upcoming of hours.slice(index, index + 6)) {
      const baselineUsage = usage(upcoming, previous.mode);
      change.galSavedNext6h += baselineUsage.waterGal - upcoming.waterGal;
      change.kWhAddedNext6h += upcoming.coolingKWh - baselineUsage.coolingKWh;
      change.costDeltaUSD += upcoming.costUSD - baselineUsage.costUSD;
    }
    switches.push(change);
  });
  return { totals, switches };
}

/** Deterministic frontend fixtures while the shared model and feed routes are being built. */
export function demoPlan(scenario: Scenario): Plan {
  const drought = scenario.drought === "LIVE" ? "NONE" : scenario.drought;
  const hours = Array.from({ length: 72 }, (_, index): HourPlan => {
    const time = new Date(Date.parse(snapshotTime) + index * oneHour).toISOString();
    const clock = (index + 7) % 24;
    const daylight = Math.cos((clock - 15) * Math.PI / 12);
    const isAfternoon = clock >= 14 && clock < 19;
    const dryBulbF = Math.round(58 + daylight * 10 + Math.floor(index / 24) * 2 + scenario.heatOffsetF);
    const humidityPct = Math.round(63 - daylight * 15);
    const sampleStress = isAfternoon ? "ELEVATED" : "NORMAL";
    const gridStress = scenario.gridStress === "LIVE" ? sampleStress
      : scenario.gridStress === "PEAK_AFTERNOONS" ? (isAfternoon ? "PEAK" : sampleStress)
      : scenario.gridStress;
    const input: HourInput = { time, dryBulbF, humidityPct, wetBulbF: wetBulb(dryBulbF, humidityPct), gridDemandMW: Math.round(13_950 + (daylight + 1) * 2050), gridStress };
    const pick = decision(input, drought);
    return { ...input, ...pick, ...usage(input, pick.mode) };
  });
  return {
    generatedAt: snapshotTime,
    location: { county: "Mecklenburg", fips: "37119", ba: "DUK", lat: 35.2271, lon: -80.8431 },
    droughtLevel: drought, scenario, sources: { noaa: "fallback", drought: "fallback", eia: "fallback" },
    hours, dailyCapGal: cap[drought], ...summarize({ hours }),
  };
}

/** Keep frontend overrides usable until Lonzo's shared applyOverride and summarize exports land. */
export function overridePlan(plan: Plan, hourIndex: number, mode: CoolingMode): Plan {
  const hours = plan.hours.map((hour, index) => index === hourIndex
    ? { ...hour, ...usage(hour, mode), mode, reasonCode: "OPERATOR_OVERRIDE", overridden: true }
    : hour);
  return { ...plan, hours, ...summarize({ hours }) };
}

export function sampleExplain(plan: Plan, sample: boolean): ExplainResult {
  const counts = plan.hours.reduce((values, hour) => {
    values[hour.mode] += 1;
    return values;
  }, { EVAPORATIVE: 0, DRY: 0, HYBRID: 0 });
  const primaryMode = (Object.keys(counts) as CoolingMode[]).reduce((current, mode) => counts[mode] > counts[current] ? mode : current);
  const cards = plan.switches.slice(0, 8).map((point) => {
    const hour = plan.hours[point.hourIndex];
    const droughtSource = sample || plan.scenario.drought !== "LIVE" || plan.sources.drought === "fallback" ? "Scenario drought" : "U.S. Drought Monitor";
    const weatherSource = sample || plan.scenario.heatOffsetF !== 0 || plan.sources.noaa === "fallback" ? "Scenario weather" : "NOAA weather";
    const powerSource = sample || plan.scenario.gridStress !== "LIVE" || plan.sources.eia === "fallback" ? "Scenario grid" : "EIA-930";
    const gallons = number(Math.abs(point.galSavedNext6h));
    const power = number(Math.abs(point.kWhAddedNext6h));
    const window = Math.min(6, plan.hours.length - point.hourIndex);
    return {
      hourIndex: point.hourIndex,
      title: `${modeNames.en[point.toMode]} cooling at ${localTime(point.time, { weekday: "short", hour: "numeric" })}`,
      explanation: `Compared with keeping ${modeNames.en[point.fromMode].toLowerCase()} cooling, the next ${window} ${window === 1 ? "hour uses" : "hours use"} ${gallons} modeled gallons ${point.galSavedNext6h >= 0 ? "less" : "more"} and ${power} kWh ${point.kWhAddedNext6h >= 0 ? "more" : "less"}.`,
      citations: [`${droughtSource} · ${plan.droughtLevel}`, `${weatherSource} · ${number(hour.wetBulbF, 1)}°F wet bulb`, `${powerSource} · ${hour.gridStress.toLowerCase()}`],
    };
  });
  return {
    headline: `${modeNames.en[primaryMode]} cooling covers ${counts[primaryMode]} of ${plan.hours.length} hours.`,
    cards,
    riskNote: "Saving water with dry cooling can increase demand on the electricity grid.",
  };
}
