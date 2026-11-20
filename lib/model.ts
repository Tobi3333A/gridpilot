// Wet-bulb, gallons, kWh, ratio (pure functions), PLAN.md section 7. All results are modeled.
import { DRY_WATER_L_PER_KWH, EVAP_POWER_SAVINGS, IT_LOAD_KW } from "./constants";
import type { CoolingMode } from "./types";

const L_PER_GAL = 3.785;

/** Linear ramp from `lo` at or below `t0` to `hi` at or above `t1`. */
function ramp(t: number, t0: number, t1: number, lo: number, hi: number): number {
  if (t <= t0) return lo;
  if (t >= t1) return hi;
  return lo + ((t - t0) / (t1 - t0)) * (hi - lo);
}

// Stull (2011) wet-bulb formula. F -> C, compute, C -> F.
export function wetBulbF(dryBulbF: number, humidityPct: number): number {
  const T = ((dryBulbF - 32) * 5) / 9;
  const RH = humidityPct;
  const tw =
    T * Math.atan(0.151977 * Math.sqrt(RH + 8.313659)) +
    Math.atan(T + RH) -
    Math.atan(RH - 1.676331) +
    0.00391838 * Math.pow(RH, 1.5) * Math.atan(0.023101 * RH) -
    4.686035;
  return (tw * 9) / 5 + 32;
}

// Dry cooling electricity as a fraction of IT load: 0.10 at 55F or below, 0.25 at 95F or above.
export function dryCoolingFraction(dryBulbF: number): number {
  return ramp(dryBulbF, 55, 95, 0.1, 0.25);
}

// Evaporative water use in liters per kWh of IT energy: 0.5 at 55F or below, 2.0 at 95F or above.
export function evapWueLPerKWh(dryBulbF: number): number {
  return ramp(dryBulbF, 55, 95, 0.5, 2.0);
}

function dryUsage(dryBulbF: number) {
  return {
    waterGal: (IT_LOAD_KW * DRY_WATER_L_PER_KWH) / L_PER_GAL,
    coolingKWh: IT_LOAD_KW * dryCoolingFraction(dryBulbF),
  };
}

function evapUsage(dryBulbF: number, wetBulb: number) {
  const savings = wetBulb > 75 ? EVAP_POWER_SAVINGS / 2 : EVAP_POWER_SAVINGS; // humid air evaporates poorly
  return {
    waterGal: (IT_LOAD_KW * evapWueLPerKWh(dryBulbF)) / L_PER_GAL,
    coolingKWh: dryUsage(dryBulbF).coolingKWh * (1 - savings),
  };
}

// For one hour, returns water (gallons) and cooling electricity (kWh) for a mode.
export function hourUsage(
  mode: CoolingMode,
  dryBulbF: number,
  wetBulb: number,
): { waterGal: number; coolingKWh: number } {
  if (mode === "DRY") return dryUsage(dryBulbF);
  if (mode === "EVAPORATIVE") return evapUsage(dryBulbF, wetBulb);
  const d = dryUsage(dryBulbF);
  const e = evapUsage(dryBulbF, wetBulb);
  return { waterGal: (d.waterGal + e.waterGal) / 2, coolingKWh: (d.coolingKWh + e.coolingKWh) / 2 };
}

// (evap water - dry water) / (dry kWh - evap kWh). Returns 0 if the denominator is 0.
export function ratioGalPerKWh(dryBulbF: number, wetBulb: number): number {
  const d = dryUsage(dryBulbF);
  const e = evapUsage(dryBulbF, wetBulb);
  const denominator = d.coolingKWh - e.coolingKWh;
  return denominator === 0 ? 0 : (e.waterGal - d.waterGal) / denominator;
}
