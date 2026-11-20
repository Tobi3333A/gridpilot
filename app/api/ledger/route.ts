// POST (approve or override) and GET (list, or CSV with ?format=csv) /api/ledger, PLAN.md section 9.
import { insertLedgerEntry, listLedgerEntries, payloadFromPlan } from "@/lib/ledger";
import type { CoolingMode, LedgerEntry, Plan } from "@/lib/types";

const MODES: CoolingMode[] = ["EVAPORATIVE", "DRY", "HYBRID"];
const MAX_REASON_LENGTH = 500;

function isPlan(v: unknown): v is Plan {
  const p = v as Plan | null;
  return (
    typeof p === "object" &&
    p !== null &&
    Array.isArray(p.hours) &&
    p.hours.length > 0 &&
    typeof p.totals === "object" &&
    p.totals !== null &&
    typeof p.droughtLevel === "string"
  );
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== "object" || parsed === null) throw new Error();
    body = parsed as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Body must be a JSON object" }, { status: 400 });
  }

  const { kind, plan } = body;
  if (kind !== "PLAN_APPROVED" && kind !== "OVERRIDE") {
    return Response.json({ error: 'kind must be "PLAN_APPROVED" or "OVERRIDE"' }, { status: 400 });
  }
  if (!isPlan(plan)) return Response.json({ error: "plan is missing or malformed" }, { status: 400 });

  const actor = typeof body.actor === "string" && body.actor.trim() ? body.actor.trim().slice(0, 100) : "Operator (demo)";

  let reason: string | null = null;
  const payload: LedgerEntry["payload"] = payloadFromPlan(plan);

  if (kind === "OVERRIDE") {
    reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (reason.length < 10) {
      return Response.json({ error: "reason is required for an override (at least 10 characters)" }, { status: 400 });
    }
    if (reason.length > MAX_REASON_LENGTH) {
      return Response.json({ error: `reason must be at most ${MAX_REASON_LENGTH} characters` }, { status: 400 });
    }
    const { overrideHourIndex, overrideMode } = body;
    if (
      typeof overrideHourIndex !== "number" ||
      !Number.isInteger(overrideHourIndex) ||
      overrideHourIndex < 0 ||
      overrideHourIndex >= plan.hours.length ||
      !MODES.includes(overrideMode as CoolingMode)
    ) {
      return Response.json({ error: "overrideHourIndex and overrideMode are required for an override" }, { status: 400 });
    }
    payload.overrideHourIndex = overrideHourIndex;
    payload.overrideMode = overrideMode as CoolingMode;
  }

  try {
    const entry = await insertLedgerEntry({ kind, actor, reason, payload });
    return Response.json(entry);
  } catch (err) {
    console.error("[ledger POST]", err instanceof Error ? err.message : err);
    return Response.json({ error: "Could not save the ledger entry" }, { status: 500 });
  }
}

/** Quote a CSV field. A leading = + - @ is prefixed with ' so spreadsheets do not run it as a formula. */
function csvField(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function GET(request: Request) {
  const csv = new URL(request.url).searchParams.get("format") === "csv";
  try {
    if (!csv) return Response.json({ entries: await listLedgerEntries(20) });

    const entries = await listLedgerEntries(1000);
    const header = ["id", "created_at", "kind", "actor", "reason", "droughtLevel", "first24hWaterGal", "dailyCapGal", "hash"];
    const rows = entries.map((e) =>
      [
        e.id,
        e.created_at,
        e.kind,
        e.actor,
        e.reason,
        e.payload?.droughtLevel,
        e.payload?.totals?.first24hWaterGal,
        e.payload?.dailyCapGal,
        e.hash,
      ]
        .map(csvField)
        .join(","),
    );
    return new Response([header.join(","), ...rows].join("\r\n") + "\r\n", {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="water-watch-ledger.csv"',
      },
    });
  } catch (err) {
    console.error("[ledger GET]", err instanceof Error ? err.message : err);
    return Response.json({ error: "Could not read the ledger" }, { status: 500 });
  }
}
