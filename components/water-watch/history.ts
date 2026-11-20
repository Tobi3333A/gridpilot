import type { CoolingMode, Plan } from "@/lib/types";
import { ApiError, writeLedgerEntry } from "./api";

type PlanAction = { kind: "PLAN_APPROVED"; plan: Plan }
  | { kind: "OVERRIDE"; plan: Plan; reason: string; overrideHourIndex: number; overrideMode: CoolingMode };

export function submitPlan(action: PlanAction) {
  return writeLedgerEntry({ actor: "Operator (demo)", ...action }, AbortSignal.timeout(30_000));
}

export async function downloadLedgerCsv(signal?: AbortSignal) {
  const response = await fetch("/api/ledger?format=csv", { signal, cache: "no-store" });
  if (!response.ok) throw new ApiError(response.status, "The audit log could not be exported.");
  const contentType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (contentType !== "text/csv" && contentType !== "application/csv") throw new ApiError(502, "The service did not return a CSV file.");
  const csv = await response.blob();
  if (!csv.size) throw new ApiError(502, "The service returned an empty export.");

  const url = URL.createObjectURL(csv);
  const link = document.createElement("a");
  link.href = url;
  link.download = "water-watch-ledger.csv";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
