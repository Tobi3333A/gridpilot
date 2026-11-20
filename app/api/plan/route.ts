// GET /api/plan?drought=LIVE&heat=0&grid=LIVE -> Plan. Owner: Isa. PLAN.md section 9.
// Live data (NOAA, Drought Monitor, EIA) + What-If scenario -> Lonzo's engine -> Plan.
import { buildPlanHours, summarize } from "@/lib/engine";
import { wetBulbF } from "@/lib/model";
import { getDroughtLevel } from "@/lib/sources/drought";
import { getGridForecast } from "@/lib/sources/eia";
import { getNoaaForecast } from "@/lib/sources/noaa";
import type { DroughtLevel, GridStress, HourInput, Plan, Scenario } from "@/lib/types";

const DROUGHT = ["LIVE", "NONE", "D0", "D1", "D2", "D3", "D4"];
const GRID = ["LIVE", "NORMAL", "ELEVATED", "PEAK", "PEAK_AFTERNOONS"];

const LOCATION = { county: "Mecklenburg County", fips: "37119", ba: "DUK", lat: 35.2271, lon: -80.8431 };

function parseScenario(params: URLSearchParams): Scenario | string {
  const drought = params.get("drought") ?? "LIVE";
  const grid = params.get("grid") ?? "LIVE";
  const heat = Number(params.get("heat") ?? "0");
  if (!DROUGHT.includes(drought)) return `drought must be one of ${DROUGHT.join(", ")}`;
  if (!GRID.includes(grid)) return `grid must be one of ${GRID.join(", ")}`;
  if (!Number.isFinite(heat) || heat < 0 || heat > 30) return "heat must be a number from 0 to 30";
  return { drought, heatOffsetF: heat, gridStress: grid } as Scenario;
}

/** Stress tier for one hour after applying the What-If grid setting. */
function applyGridScenario(scenario: Scenario["gridStress"], live: GridStress, time: string): GridStress {
  if (scenario === "LIVE") return live;
  if (scenario === "PEAK_AFTERNOONS") {
    const hour = Number(time.slice(11, 13)); // local Charlotte hour, read from the ISO string
    return hour >= 14 && hour <= 18 ? "PEAK" : live; // 2:00 PM to 6:59 PM
  }
  return scenario;
}

export async function GET(request: Request) {
  const scenario = parseScenario(new URL(request.url).searchParams);
  if (typeof scenario === "string") return Response.json({ error: scenario }, { status: 400 });

  try {
    // The sources never throw: on any failure they return backup data with status "fallback".
    const [noaa, drought] = await Promise.all([getNoaaForecast(), getDroughtLevel()]);
    const eia = await getGridForecast(noaa.data.map((h) => h.time));

    const inputs: HourInput[] = noaa.data.map((w, i) => {
      const dryBulbF = Math.round((w.dryBulbF + scenario.heatOffsetF) * 10) / 10;
      const grid = eia.data[i];
      return {
        time: w.time,
        dryBulbF,
        humidityPct: w.humidityPct,
        wetBulbF: Math.round(wetBulbF(dryBulbF, w.humidityPct) * 10) / 10,
        gridDemandMW: grid.gridDemandMW,
        gridStress: applyGridScenario(scenario.gridStress, grid.gridStress, w.time),
      };
    });

    const droughtLevel: DroughtLevel = scenario.drought === "LIVE" ? drought.data.level : scenario.drought;
    const hours = buildPlanHours(inputs, droughtLevel);
    const { totals, dailyCapGal, switches } = summarize(hours, droughtLevel);

    const plan: Plan = {
      generatedAt: new Date().toISOString(),
      location: LOCATION,
      droughtLevel,
      scenario,
      sources: { noaa: noaa.status, drought: drought.status, eia: eia.status },
      hours,
      totals,
      dailyCapGal,
      switches,
    };
    return Response.json(plan);
  } catch (err) {
    console.error("[plan]", err instanceof Error ? err.message : err);
    return Response.json({ error: "Could not build the plan" }, { status: 500 });
  }
}
