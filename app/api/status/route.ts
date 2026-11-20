// GET /api/status: public badge and today's numbers -> PublicStatus. PLAN.md section 9.
// Based on the latest PLAN_APPROVED or OVERRIDE entry.
import { listLedgerEntries } from "@/lib/ledger";
import type { LedgerEntry, PublicStatus } from "@/lib/types";

const NO_PLAN: PublicStatus = {
  badge: "NO_PLAN",
  currentMode: null,
  droughtLevel: null,
  todayWaterGal: 0,
  dailyCapGal: null,
  todayCoolingMWh: 0,
  avgRatioGalPerKWh: 0,
  overridesToday: 0,
  lastApprovedAt: null,
  latestEntryHash: null,
};

/** Calendar day in Charlotte, e.g. "2026-11-21". */
const charlotteDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });

/** The plan hour that is current now (the first hour if the plan starts later, the last if it has ended). */
function currentHour(hours: LedgerEntry["payload"]["hours"], now: number) {
  let current = hours[0];
  for (const h of hours) {
    if (Date.parse(h.time) <= now) current = h;
  }
  return current;
}

export async function GET() {
  try {
    const entries = await listLedgerEntries(200); // newest first
    const latest = entries.find((e) => e.kind === "PLAN_APPROVED" || e.kind === "OVERRIDE");
    if (!latest) return Response.json(NO_PLAN);

    const { payload } = latest;
    const todayWaterGal = payload.totals.first24hWaterGal;
    const dailyCapGal = payload.dailyCapGal;
    const first24 = payload.hours.slice(0, 24);
    const today = charlotteDay(new Date());

    const status: PublicStatus = {
      badge: dailyCapGal === null || todayWaterGal <= dailyCapGal ? "PROMISE_KEPT" : "VARIANCE_UNDER_REVIEW",
      currentMode: payload.hours.length ? currentHour(payload.hours, Date.now()).mode : null,
      droughtLevel: payload.droughtLevel,
      todayWaterGal,
      dailyCapGal,
      todayCoolingMWh: Math.round((first24.reduce((sum, h) => sum + h.coolingKWh, 0) / 1000) * 10) / 10,
      avgRatioGalPerKWh: payload.totals.avgRatioGalPerKWh,
      overridesToday: entries.filter((e) => e.kind === "OVERRIDE" && charlotteDay(new Date(e.created_at)) === today).length,
      lastApprovedAt: entries.find((e) => e.kind === "PLAN_APPROVED")?.created_at ?? null,
      latestEntryHash: latest.hash,
    };
    return Response.json(status);
  } catch (err) {
    console.error("[status]", err instanceof Error ? err.message : err);
    return Response.json({ error: "Could not read the status" }, { status: 500 });
  }
}
