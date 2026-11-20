import type { DroughtLevel, Scenario } from "@/lib/types";

export const baseline: Scenario = { drought: "LIVE", heatOffsetF: 0, gridStress: "LIVE" };
export const julyHeat: Scenario = { drought: "D1", heatOffsetF: 30, gridStress: "PEAK_AFTERNOONS" };
export const julyForecastHref = "/operator?scenario=july";

export const droughtNames: Record<DroughtLevel, string> = {
  NONE: "None",
  D0: "D0 Abnormally dry",
  D1: "D1 Moderate drought",
  D2: "D2 Severe drought",
  D3: "D3 Extreme drought",
  D4: "D4 Exceptional drought",
};

export const gridNames: Record<Scenario["gridStress"], string> = {
  LIVE: "Live",
  NORMAL: "Normal",
  ELEVATED: "Elevated",
  PEAK: "Peak",
  PEAK_AFTERNOONS: "Peak afternoons",
};

export function isSimulation({ drought, heatOffsetF, gridStress }: Scenario) {
  return drought !== "LIVE" || heatOffsetF !== 0 || gridStress !== "LIVE";
}

export function scenarioKey({ drought, heatOffsetF, gridStress }: Scenario) {
  return new URLSearchParams({ drought, heat: String(heatOffsetF), grid: gridStress }).toString();
}
