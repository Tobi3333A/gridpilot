// U.S. Drought Monitor, Mecklenburg County (FIPS 37119), PLAN.md section 8. Owner: Isa.
import type { DroughtLevel } from "@/lib/types";
import { cached, fetchJson, isRecord, type SourceResult } from "./util";

const FIPS = "37119";
const COVERAGE_THRESHOLD_PCT = 30;
const CATEGORIES = ["d4", "d3", "d2", "d1", "d0"] as const;

export interface DroughtReading {
  level: DroughtLevel;
  mapDate: string | null; // weekly map date, null on fallback
}

function usdmDate(d: Date): string {
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`;
}

async function loadLive(): Promise<DroughtReading> {
  const now = new Date();
  const start = new Date(now.getTime() - 30 * 24 * 3_600_000);
  // statisticsType=1 is cumulative: d1 means "D1 or worse", so the highest category
  // covering at least 30% of the county is the first one (D4 down to D0) that passes.
  const url =
    "https://usdmdataservices.unl.edu/api/CountyStatistics/GetDroughtSeverityStatisticsByAreaPercent" +
    `?aoi=${FIPS}&startdate=${usdmDate(start)}&enddate=${usdmDate(now)}&statisticsType=1`;
  const rows = await fetchJson(url);
  if (!Array.isArray(rows) || rows.length === 0) throw new Error("Drought Monitor returned no rows");

  const valid = rows.filter(
    (r): r is Record<string, unknown> => isRecord(r) && typeof r.mapDate === "string" && CATEGORIES.every((c) => typeof r[c] === "number"),
  );
  if (valid.length === 0) throw new Error("Drought Monitor rows malformed");

  // Do not trust the response order: take the newest map.
  const latest = valid.reduce((a, b) => (String(a.mapDate) >= String(b.mapDate) ? a : b));
  const hit = CATEGORIES.find((c) => (latest[c] as number) >= COVERAGE_THRESHOLD_PCT);
  return {
    level: hit ? (hit.toUpperCase() as DroughtLevel) : "NONE",
    mapDate: String(latest.mapDate).slice(0, 10),
  };
}

export async function getDroughtLevel(): Promise<SourceResult<DroughtReading>> {
  try {
    return { data: await cached("drought", loadLive), status: "live" };
  } catch {
    return { data: { level: "NONE", mapDate: null }, status: "fallback" };
  }
}
