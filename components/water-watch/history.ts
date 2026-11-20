import type { CoolingMode, LedgerEntry, Plan, PublicStatus, Scenario } from "@/lib/types";
import { ApiError, isLedgerEntry, isScenario, writeLedgerEntry, type VerifyResult } from "./api";

export type { VerifyResult } from "./api";

const storageKey = "water-watch.demo-ledger.v1";
const genesis = "0".repeat(64);

export type DemoRecord = { entry: LedgerEntry; scenario: Scenario };
export type PlanAction = { kind: "PLAN_APPROVED"; plan: Plan }
  | { kind: "OVERRIDE"; plan: Plan; reason: string; overrideHourIndex: number; overrideMode: CoolingMode };

export const emptyStatus: PublicStatus = {
  badge: "NO_PLAN", currentMode: null, droughtLevel: null, todayWaterGal: 0, dailyCapGal: null,
  todayCoolingMWh: 0, avgRatioGalPerKWh: 0, overridesToday: 0, lastApprovedAt: null, latestEntryHash: null,
};

export function submitPlan(action: PlanAction, simulation: boolean) {
  // Keep the actor value defined by the current ledger contract.
  return simulation ? appendDemoRecord(action) : writeLedgerEntry({ actor: "Operator (demo)", ...action });
}

function isStoredRecord(value: unknown): value is DemoRecord {
  return value !== null && typeof value === "object" && "entry" in value && "scenario" in value
    && isLedgerEntry(value.entry) && isScenario(value.scenario);
}

export function readDemoRecords(): DemoRecord[] {
  const raw = localStorage.getItem(storageKey);
  if (!raw) return [];
  const records: unknown = JSON.parse(raw);
  if (!Array.isArray(records) || !records.every(isStoredRecord)) throw new Error("The simulation audit log could not be read.");
  return records;
}

async function demoHash({ entry, scenario }: DemoRecord) {
  if (!globalThis.crypto?.subtle) throw new Error("Open Water Watch over HTTPS or localhost to use the simulation audit log.");
  const text = [entry.prev_hash, entry.kind, entry.actor, entry.reason ?? "",
    JSON.stringify({ payload: entry.payload, scenario }), entry.created_at].join("|");
  const buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function appendDemoRecord(action: PlanAction) {
  const append = async () => {
    const records = readDemoRecords();
    const previous = records.at(-1)?.entry;
    const { plan, kind } = action;
    const payload: LedgerEntry["payload"] = {
      droughtLevel: plan.droughtLevel, dailyCapGal: plan.dailyCapGal, totals: plan.totals,
      hours: plan.hours.map(({ time, mode, waterGal, coolingKWh, overridden }) => ({ time, mode, waterGal, coolingKWh, overridden })),
    };
    if (kind === "OVERRIDE") {
      payload.overrideHourIndex = action.overrideHourIndex;
      payload.overrideMode = action.overrideMode;
    }
    const entry: LedgerEntry = {
      id: (previous?.id ?? 0) + 1, created_at: new Date().toISOString(),
      kind, actor: "Simulation operator", reason: kind === "OVERRIDE" ? action.reason : null,
      payload, prev_hash: previous?.hash ?? genesis, hash: "",
    };
    const record = { entry, scenario: plan.scenario };
    entry.hash = await demoHash(record);
    localStorage.setItem(storageKey, JSON.stringify([...records, record]));
    return entry;
  };
  return navigator.locks ? navigator.locks.request(storageKey, append) : append();
}

export function publicDemoSnapshot(records: DemoRecord[]) {
  const approved = records.findLast(({ entry }) => entry.kind === "PLAN_APPROVED");
  const entry = approved?.entry;
  const entries = records.map(({ entry }) => entry).reverse();
  if (!entry) return { status: emptyStatus, entries, approved };
  const { dailyCapGal, totals, droughtLevel, hours } = entry.payload;
  const firstDay = hours.slice(0, 24);
  const status: PublicStatus = {
    badge: dailyCapGal === null || totals.first24hWaterGal <= dailyCapGal ? "PROMISE_KEPT" : "VARIANCE_UNDER_REVIEW",
    currentMode: hours[0]?.mode ?? null, droughtLevel, dailyCapGal, todayWaterGal: totals.first24hWaterGal,
    todayCoolingMWh: firstDay.reduce((sum, hour) => sum + hour.coolingKWh, 0) / 1000,
    avgRatioGalPerKWh: totals.avgRatioGalPerKWh,
    overridesToday: firstDay.filter((hour) => hour.overridden).length,
    lastApprovedAt: entry.created_at, latestEntryHash: entries[0]?.hash ?? null,
  };
  return { status, entries, approved };
}

export async function verifyDemo(): Promise<VerifyResult> {
  const records = readDemoRecords();
  let expectedPrevious = genesis;
  for (const record of records) {
    if (record.entry.prev_hash !== expectedPrevious || record.entry.hash !== await demoHash(record)) {
      return { ok: false, brokenAtId: record.entry.id };
    }
    expectedPrevious = record.entry.hash;
  }
  return { ok: true, count: records.length };
}

function downloadCsvFile(file: Blob, filename: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadLiveCsv(signal?: AbortSignal) {
  const response = await fetch("/api/ledger?format=csv", { signal, cache: "no-store" });
  if (!response.ok) throw new ApiError(response.status, "The audit log could not be exported.");
  const contentType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (contentType !== "text/csv" && contentType !== "application/csv") throw new ApiError(502, "The service did not return a CSV file.");
  const csv = await response.blob();
  if (!csv.size) throw new ApiError(502, "The service returned an empty export.");
  downloadCsvFile(csv, "water-watch-audit-log.csv");
}

export function downloadDemoCsv(entries: LedgerEntry[]) {
  const csvCell = (value: string | number | null) => {
    const text = String(value ?? "");
    const neutralized = typeof value === "string" && /^(?:[\t\r\n]|\s*[=+@-])/.test(text) ? `'${text}` : text;
    return `"${neutralized.replaceAll('"', '""')}"`;
  };
  const fields = ["id", "created_at", "kind", "actor", "reason", "droughtLevel", "first24hWaterGal", "dailyCapGal", "hash"];
  const rows = entries.map(({ id, created_at, kind, actor, reason, payload, hash }) =>
    [id, created_at, kind, actor, reason, payload.droughtLevel, payload.totals.first24hWaterGal, payload.dailyCapGal, hash].map(csvCell).join(","));
  const csv = new Blob([[fields.join(","), ...rows].join("\r\n")], { type: "text/csv;charset=utf-8" });
  downloadCsvFile(csv, "water-watch-simulation-audit-log.csv");
}
