// GET /api/plan?drought=LIVE&heat=0&grid=LIVE -> Plan. Owner: Isa. PLAN.md section 9.
//
// TEMPORARY: until Lonzo's engine (lib/engine.ts, lib/model.ts) is merged this returns MOCK_PLAN.
// Once merged, replace the mock with the real pipeline:
//   getNoaaForecast() -> getGridForecast(times) -> getDroughtLevel() -> apply Scenario
//   -> wetBulbF -> buildPlanHours -> summarize -> Plan   (sources are in lib/sources/*).
import * as mockData from "@/lib/mock-data";
import type { Plan, Scenario } from "@/lib/types";

const DROUGHT = ["LIVE", "NONE", "D0", "D1", "D2", "D3", "D4"];
const GRID = ["LIVE", "NORMAL", "ELEVATED", "PEAK", "PEAK_AFTERNOONS"];

function parseScenario(params: URLSearchParams): Scenario | string {
  const drought = params.get("drought") ?? "LIVE";
  const grid = params.get("grid") ?? "LIVE";
  const heat = Number(params.get("heat") ?? "0");
  if (!DROUGHT.includes(drought)) return `drought must be one of ${DROUGHT.join(", ")}`;
  if (!GRID.includes(grid)) return `grid must be one of ${GRID.join(", ")}`;
  if (!Number.isFinite(heat) || heat < 0 || heat > 30) return "heat must be a number from 0 to 30";
  return { drought, heatOffsetF: heat, gridStress: grid } as Scenario;
}

export async function GET(request: Request) {
  const scenario = parseScenario(new URL(request.url).searchParams);
  if (typeof scenario === "string") return Response.json({ error: scenario }, { status: 400 });

  // Read by name so this compiles before Lonzo's mock-data exists.
  const mocks: Record<string, unknown> = { ...mockData };
  const mockPlan = mocks.MOCK_PLAN as Plan | undefined;
  if (!mockPlan) {
    return Response.json({ error: "MOCK_PLAN not available yet (waiting for lib/mock-data.ts)" }, { status: 503 });
  }
  return Response.json(mockPlan);
}
