// Hash chain helpers and ledger database access, PLAN.md sections 10 and 11.
import { createHash } from "crypto";
import { getSupabase } from "./supabase";
import type { LedgerEntry, LedgerKind, Plan } from "./types";

export const GENESIS_HASH = "0".repeat(64);

export function computeHash(
  prevHash: string,
  kind: string,
  actor: string,
  reason: string | null,
  payloadText: string,
  createdAt: string,
): string {
  // sha256 hex of prevHash + "|" + kind + "|" + actor + "|" + (reason ?? "") + "|" + payloadText + "|" + createdAt
  const text = [prevHash, kind, actor, reason ?? "", payloadText, createdAt].join("|");
  return createHash("sha256").update(text).digest("hex");
}

/** One database row. `payload_text` is the exact string that was hashed (jsonb can reorder keys). */
interface LedgerRow extends LedgerEntry {
  payload_text: string;
}

const COLUMNS = "id, created_at, kind, actor, reason, payload, payload_text, prev_hash, hash";

function toEntry(row: LedgerRow): LedgerEntry {
  const { payload_text: _payloadText, ...entry } = row;
  return entry;
}

/** The ledger payload for an approved or overridden plan. */
export function payloadFromPlan(plan: Plan): LedgerEntry["payload"] {
  return {
    droughtLevel: plan.droughtLevel,
    dailyCapGal: plan.dailyCapGal,
    totals: plan.totals,
    hours: plan.hours.map(({ time, mode, waterGal, coolingKWh, overridden }) => ({
      time,
      mode,
      waterGal,
      coolingKWh,
      ...(overridden ? { overridden } : {}),
    })),
  };
}

export interface NewLedgerEntry {
  kind: LedgerKind;
  actor: string;
  reason: string | null;
  /** Plain JSON object. For METER_CHECK (stretch goal) it can be { readingGal, reportedGal, diffPct, match }. */
  payload: object;
}

/**
 * Adds one entry to the chain: reads the latest hash (or 64 zeros), sets created_at here
 * (not in the database) so the exact same string is hashed and stored, then inserts.
 * Throws on a database error. Entries are added one at a time; two simultaneous inserts
 * could point at the same previous entry, which is fine for a demo.
 */
export async function insertLedgerEntry(input: NewLedgerEntry): Promise<LedgerEntry> {
  const db = getSupabase();

  const latest = await db.from("ledger").select("hash").order("id", { ascending: false }).limit(1);
  if (latest.error) throw new Error("Could not read the latest ledger entry");
  const prevHash: string = latest.data?.[0]?.hash ?? GENESIS_HASH;

  const createdAt = new Date().toISOString();
  const payloadText = JSON.stringify(input.payload);
  const hash = computeHash(prevHash, input.kind, input.actor, input.reason, payloadText, createdAt);

  const inserted = await db
    .from("ledger")
    .insert({
      created_at: createdAt,
      kind: input.kind,
      actor: input.actor,
      reason: input.reason,
      payload: input.payload,
      payload_text: payloadText,
      prev_hash: prevHash,
      hash,
    })
    .select(COLUMNS)
    .single();
  if (inserted.error) throw new Error("Could not save the ledger entry");
  return toEntry(inserted.data as LedgerRow);
}

/** Newest first. */
export async function listLedgerEntries(limit: number): Promise<LedgerEntry[]> {
  const res = await getSupabase().from("ledger").select(COLUMNS).order("id", { ascending: false }).limit(limit);
  if (res.error) throw new Error("Could not read the ledger");
  return (res.data as LedgerRow[]).map(toEntry);
}

export type VerifyResult = { ok: true; count: number } | { ok: false; brokenAtId: number };

/**
 * Recomputes every hash, oldest to newest. Always hashes `payload_text`, never the jsonb column.
 * An entry is broken if its prev_hash is not the previous entry's hash or its own hash does not match.
 */
export function verifyRows(rows: Pick<LedgerRow, "id" | "created_at" | "kind" | "actor" | "reason" | "payload_text" | "prev_hash" | "hash">[]): VerifyResult {
  let expectedPrev = GENESIS_HASH;
  for (const row of rows) {
    const expected = computeHash(row.prev_hash, row.kind, row.actor, row.reason, row.payload_text, row.created_at);
    if (row.prev_hash !== expectedPrev || row.hash !== expected) return { ok: false, brokenAtId: row.id };
    expectedPrev = row.hash;
  }
  return { ok: true, count: rows.length };
}

/** Reads the whole chain (oldest first, in pages of 1000) and verifies it. */
export async function verifyLedger(): Promise<VerifyResult> {
  const db = getSupabase();
  const rows: LedgerRow[] = [];
  for (let from = 0; ; from += 1000) {
    const res = await db.from("ledger").select(COLUMNS).order("id", { ascending: true }).range(from, from + 999);
    if (res.error) throw new Error("Could not read the ledger");
    rows.push(...(res.data as LedgerRow[]));
    if (res.data.length < 1000) break;
  }
  return verifyRows(rows);
}
