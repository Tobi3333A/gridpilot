// GET /api/ledger/verify: recompute the hash chain. PLAN.md section 9.
// Returns { ok: true, count } or { ok: false, brokenAtId }.
import { verifyLedger } from "@/lib/ledger";

export async function GET() {
  try {
    return Response.json(await verifyLedger());
  } catch (err) {
    console.error("[ledger verify]", err instanceof Error ? err.message : err);
    return Response.json({ error: "Could not verify the ledger" }, { status: 500 });
  }
}
