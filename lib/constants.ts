// Facility and price constants, PLAN.md section 7. All facility numbers are modeled.
import type { DroughtLevel, GridStress } from "./types";

export const IT_LOAD_KW = 120_000; // 120 MW
export const WATER_PRICE_PER_GAL = 0.008; // $8 per 1,000 gallons
export const POWER_PRICE: Record<GridStress, number> = { NORMAL: 0.08, ELEVATED: 0.15, PEAK: 0.3 }; // $ per kWh
export const DRY_WATER_L_PER_KWH = 0.02; // dry cooling uses almost no water
export const EVAP_POWER_SAVINGS = 0.15; // evaporative saves 15% of dry cooling power
export const DAILY_CAP_GAL: Record<DroughtLevel, number | null> = {
  NONE: null,
  D0: null,
  D1: 500_000,
  D2: 300_000,
  D3: 150_000,
  D4: 150_000,
};
