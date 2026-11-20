// POST /api/report: PublicStatus + lang -> PublicReport. Owner: Isa. PLAN.md section 9.
import { askClaudeJson } from "@/lib/claude";
import { buildReportUser, reportSystem, validateReport } from "@/lib/prompts";
import type { Lang, PublicStatus } from "@/lib/types";

export const maxDuration = 60;

const BADGES = ["PROMISE_KEPT", "VARIANCE_UNDER_REVIEW", "NO_PLAN"];

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const { status, lang } = (body ?? {}) as { status?: PublicStatus; lang?: Lang };
  if (lang !== "en" && lang !== "es") {
    return Response.json({ error: 'lang must be "en" or "es"' }, { status: 400 });
  }
  if (typeof status !== "object" || status === null || !BADGES.includes(status.badge)) {
    return Response.json({ error: "Body must include a PublicStatus as status" }, { status: 400 });
  }

  try {
    const report = await askClaudeJson(reportSystem(lang), buildReportUser(status, lang), validateReport, 2000);
    return Response.json(report);
  } catch (err) {
    console.error("[report]", err instanceof Error ? err.message : err);
    return Response.json({ error: "Could not generate the report" }, { status: 500 });
  }
}
