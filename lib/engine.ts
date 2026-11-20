// Mode decision rules and buildPlanHours (pure functions), PLAN.md section 7.
import { DAILY_CAP_GAL, POWER_PRICE, WATER_PRICE_PER_GAL } from "./constants";
import { hourUsage, ratioGalPerKWh } from "./model";
import type { CoolingMode, DroughtLevel, GridStress, HourInput, HourPlan, Plan, SwitchPoint } from "./types";

const round = (n: number, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
};

const DROUGHT_RANK: Record<DroughtLevel, number> = { NONE: -1, D0: 0, D1: 1, D2: 2, D3: 3, D4: 4 };

function costOf(waterGal: number, coolingKWh: number, stress: GridStress): number {
  return waterGal * WATER_PRICE_PER_GAL + coolingKWh * POWER_PRICE[stress];
}

// Rules, checked in this order (PLAN.md section 7).
export function decideMode(input: HourInput, drought: DroughtLevel): { mode: CoolingMode; reasonCode: string } {
  const inDrought = DROUGHT_RANK[drought] >= DROUGHT_RANK.D1;
  if (inDrought && input.gridStress === "PEAK") return { mode: "HYBRID", reasonCode: "DROUGHT_AND_GRID_PEAK" };
  if (inDrought) return { mode: "DRY", reasonCode: `DROUGHT_${drought}` };
  if (input.gridStress === "PEAK" || input.gridStress === "ELEVATED") {
    return { mode: "EVAPORATIVE", reasonCode: `GRID_${input.gridStress}` };
  }
  if (input.wetBulbF > 75) return { mode: "HYBRID", reasonCode: "HUMID" };
  return { mode: "EVAPORATIVE", reasonCode: "DEFAULT_EVAP" };
}

function planHour(input: HourInput, mode: CoolingMode, reasonCode: string, overridden?: boolean): HourPlan {
  const usage = hourUsage(mode, input.dryBulbF, input.wetBulbF);
  const hour: HourPlan = {
    ...input,
    mode,
    reasonCode,
    waterGal: round(usage.waterGal),
    coolingKWh: round(usage.coolingKWh),
    ratioGalPerKWh: round(ratioGalPerKWh(input.dryBulbF, input.wetBulbF), 2),
    costUSD: round(costOf(usage.waterGal, usage.coolingKWh, input.gridStress), 2),
  };
  if (overridden) hour.overridden = true;
  return hour;
}

// Fills mode, reason, usage, ratio and cost for every hour.
export function buildPlanHours(inputs: HourInput[], drought: DroughtLevel): HourPlan[] {
  return inputs.map((input) => {
    const { mode, reasonCode } = decideMode(input, drought);
    return planHour(input, mode, reasonCode);
  });
}

// Recomputes one hour in the chosen mode and marks it overridden.
export function applyOverride(hours: HourPlan[], hourIndex: number, mode: CoolingMode): HourPlan[] {
  return hours.map((h, i) => (i === hourIndex ? planHour(h, mode, "OVERRIDE", true) : h));
}

export function summarize(
  hours: HourPlan[],
  drought: DroughtLevel,
): { totals: Plan["totals"]; dailyCapGal: number | null; switches: SwitchPoint[] } {
  const sum = (items: HourPlan[], f: (h: HourPlan) => number) => items.reduce((acc, h) => acc + f(h), 0);

  const totals = {
    waterGal: round(sum(hours, (h) => h.waterGal)),
    coolingMWh: round(sum(hours, (h) => h.coolingKWh) / 1000, 1),
    costUSD: round(sum(hours, (h) => h.costUSD), 2),
    avgRatioGalPerKWh: hours.length ? round(sum(hours, (h) => h.ratioGalPerKWh) / hours.length, 2) : 0,
    first24hWaterGal: round(sum(hours.slice(0, 24), (h) => h.waterGal)),
  };

  // Every hour whose mode differs from the previous hour, with deltas over the next 6 hours
  // compared to staying in the old mode.
  const switches: SwitchPoint[] = [];
  for (let i = 1; i < hours.length; i++) {
    const fromMode = hours[i - 1].mode;
    const toMode = hours[i].mode;
    if (fromMode === toMode) continue;

    let galSaved = 0;
    let kWhAdded = 0;
    let costDelta = 0;
    for (const h of hours.slice(i, i + 6)) {
      const stay = hourUsage(fromMode, h.dryBulbF, h.wetBulbF);
      galSaved += stay.waterGal - h.waterGal;
      kWhAdded += h.coolingKWh - stay.coolingKWh;
      costDelta += h.costUSD - costOf(stay.waterGal, stay.coolingKWh, h.gridStress);
    }
    switches.push({
      hourIndex: i,
      time: hours[i].time,
      fromMode,
      toMode,
      reasonCode: hours[i].reasonCode,
      galSavedNext6h: round(galSaved),
      kWhAddedNext6h: round(kWhAdded),
      costDeltaUSD: round(costDelta, 2),
    });
  }

  return { totals, dailyCapGal: DAILY_CAP_GAL[drought], switches };
}
