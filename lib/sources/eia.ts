// EIA-930 Duke Energy Carolinas (DUK) demand and grid stress tier, PLAN.md section 8. Owner: Isa.
// EIA_API_KEY is server-only. It sits in the request URL, so errors here never include the URL.
import type { GridStress } from "@/lib/types";
import { cached, fetchJson, hourEpoch, isRecord, type SourceResult } from "./util";

export interface GridHour {
  time: string;
  gridDemandMW: number;
  gridStress: GridStress;
}

interface EiaData {
  demand: Map<number, number>; // actual demand "D", keyed by UTC hour epoch
  forecast: Map<number, number>; // day-ahead forecast "DF"
  maxLast7Days: number;
}

const HOUR_MS = 3_600_000;
const FALLBACK_MAX_MW = 18_000;

export function stressFor(demandMW: number, maxMW: number): GridStress {
  const ratio = maxMW > 0 ? demandMW / maxMW : 0;
  if (ratio >= 0.95) return "PEAK";
  if (ratio >= 0.85) return "ELEVATED";
  return "NORMAL";
}

/** Backup data: a typical double-hump daily load curve. Not real demand. */
export function fallbackGrid(times: string[]): GridHour[] {
  return times.map((time) => {
    const hour = Number(time.slice(11, 13));
    const morning = Math.exp(-((hour - 8) ** 2) / 18);
    const evening = Math.exp(-((hour - 18) ** 2) / 18);
    const gridDemandMW = Math.round(12_500 + 3_200 * morning + 4_200 * evening);
    return { time, gridDemandMW, gridStress: stressFor(gridDemandMW, FALLBACK_MAX_MW) };
  });
}

async function loadLive(): Promise<EiaData> {
  const key = process.env.EIA_API_KEY;
  if (!key) throw new Error("EIA_API_KEY not set");

  const url =
    "https://api.eia.gov/v2/electricity/rto/region-data/data/" +
    `?api_key=${encodeURIComponent(key)}&frequency=hourly&data[0]=value` +
    "&facets[respondent][]=DUK&facets[type][]=D&facets[type][]=DF" +
    "&sort[0][column]=period&sort[0][direction]=desc&length=500";
  const body = await fetchJson(url);
  const rows = isRecord(body) && isRecord(body.response) ? body.response.data : null;
  if (!Array.isArray(rows)) throw new Error("EIA response malformed");

  const demand = new Map<number, number>();
  const forecast = new Map<number, number>();
  for (const r of rows) {
    if (!isRecord(r) || typeof r.period !== "string") continue;
    const value = Number(r.value); // EIA sends values as strings
    const epoch = hourEpoch(`${r.period}:00:00Z`); // hourly periods are UTC, like "2026-11-20T10"
    if (!Number.isFinite(value) || !Number.isFinite(epoch)) continue;
    if (r.type === "D") demand.set(epoch, value);
    else if (r.type === "DF") forecast.set(epoch, value);
  }
  if (demand.size < 24) throw new Error("EIA returned too little demand data");

  const latest = Math.max(...demand.keys());
  let maxLast7Days = 0;
  for (const [epoch, mw] of demand) if (epoch > latest - 7 * 24) maxLast7Days = Math.max(maxLast7Days, mw);
  return { demand, forecast, maxLast7Days };
}

/**
 * Demand and stress tier for each requested hour (ISO strings, normally the NOAA hours).
 * Uses the day-ahead forecast (DF) when it has that hour, otherwise the average of the
 * same hour of day over the last 3 days of actual demand (D).
 */
export async function getGridForecast(times: string[]): Promise<SourceResult<GridHour[]>> {
  try {
    const eia = await cached("eia", loadLive);

    // Latest 3 actual values for each UTC hour of day.
    const byHourOfDay = new Map<number, number[]>();
    for (const epoch of [...eia.demand.keys()].sort((a, b) => b - a)) {
      const h = new Date(epoch * HOUR_MS).getUTCHours();
      const list = byHourOfDay.get(h) ?? [];
      if (list.length < 3) list.push(eia.demand.get(epoch) as number);
      byHourOfDay.set(h, list);
    }

    const hours = times.map((time) => {
      const epoch = hourEpoch(time);
      let mw = eia.forecast.get(epoch);
      if (mw === undefined) {
        const same = byHourOfDay.get(new Date(epoch * HOUR_MS).getUTCHours());
        if (!same || same.length === 0) throw new Error("EIA has no data for this hour");
        mw = same.reduce((a, b) => a + b, 0) / same.length;
      }
      const gridDemandMW = Math.round(mw);
      return { time, gridDemandMW, gridStress: stressFor(gridDemandMW, eia.maxLast7Days) };
    });
    return { data: hours, status: "live" };
  } catch {
    return { data: fallbackGrid(times), status: "fallback" };
  }
}
