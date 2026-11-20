// POST /api/explain: Plan -> ExplainResult. Owner: Isa. PLAN.md section 9.
import { askClaudeJson } from "@/lib/claude";
import { EXPLAIN_SYSTEM, buildExplainUser, validateExplain } from "@/lib/prompts";
import type { Plan } from "@/lib/types";

export const maxDuration = 60;

function isPlan(v: unknown): v is Plan {
  const p = v as Plan | null;
  return (
    typeof p === "object" &&
    p !== null &&
    Array.isArray(p.hours) &&
    p.hours.length > 0 &&
    Array.isArray(p.switches) &&
    typeof p.totals === "object" &&
    p.totals !== null
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const plan = (body as { plan?: unknown } | null)?.plan;
  if (!isPlan(plan)) {
    return Response.json({ error: "Body must be { plan: Plan }" }, { status: 400 });
  }

  try {
    const result = await askClaudeJson(EXPLAIN_SYSTEM, buildExplainUser(plan), (raw) => validateExplain(raw, plan));
    return Response.json(result);
  } catch (err) {
    console.error("[explain]", err instanceof Error ? err.message : err);
    return Response.json({ error: "Could not generate explanations" }, { status: 500 });
  }
}
