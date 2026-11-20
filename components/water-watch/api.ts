import type { ExplainResult, HourPlan, Lang, LedgerEntry, Plan, PublicReport, PublicStatus, Scenario } from "@/lib/types";

export type VerifyResult = { ok: true; count: number } | { ok: false; brokenAtId: number };

type ObjectFields = Record<string, unknown>;

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const modes = new Set<unknown>(["EVAPORATIVE", "DRY", "HYBRID"]);
const droughts = new Set<unknown>(["NONE", "D0", "D1", "D2", "D3", "D4"]);
const stresses = new Set<unknown>(["NORMAL", "ELEVATED", "PEAK"]);
const sourceStates = new Set<unknown>(["live", "fallback"]);
const eventKinds = new Set<unknown>(["PLAN_APPROVED", "OVERRIDE", "METER_CHECK"]);
const badges = new Set<unknown>(["PROMISE_KEPT", "VARIANCE_UNDER_REVIEW", "NO_PLAN"]);

function fields(value: unknown): value is ObjectFields {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function quantity(value: unknown): value is number {
  return finite(value) && value >= 0;
}

function integer(value: unknown): value is number {
  return quantity(value) && Number.isSafeInteger(value);
}

function timestamp(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d\d-\d\dT/.test(value)
    && /(?:Z|[+-]\d\d:\d\d)$/i.test(value) && Number.isFinite(Date.parse(value));
}

function hash(value: unknown): value is string {
  return typeof value === "string" && /^[a-f\d]{64}$/i.test(value);
}

function validCap(value: unknown) {
  return value === null || (finite(value) && value > 0);
}

export function isScenario(value: unknown): value is Scenario {
  return fields(value) && (value.drought === "LIVE" || droughts.has(value.drought))
    && quantity(value.heatOffsetF) && value.heatOffsetF <= 30
    && (value.gridStress === "LIVE" || value.gridStress === "PEAK_AFTERNOONS" || stresses.has(value.gridStress));
}

function isTotals(value: unknown) {
  return fields(value) && quantity(value.waterGal) && quantity(value.coolingMWh)
    && quantity(value.costUSD) && quantity(value.avgRatioGalPerKWh) && quantity(value.first24hWaterGal);
}

function isScheduleHour(value: unknown): value is ObjectFields & Pick<HourPlan, "time" | "mode" | "waterGal" | "coolingKWh" | "overridden"> {
  return fields(value) && timestamp(value.time) && modes.has(value.mode)
    && quantity(value.waterGal) && quantity(value.coolingKWh)
    && (value.overridden === undefined || typeof value.overridden === "boolean");
}

function isForecastHour(value: unknown): value is HourPlan {
  if (!fields(value) || !isScheduleHour(value)) return false;
  return finite(value.dryBulbF) && quantity(value.humidityPct) && value.humidityPct <= 100 && finite(value.wetBulbF)
    && quantity(value.gridDemandMW) && stresses.has(value.gridStress) && text(value.reasonCode)
    && quantity(value.ratioGalPerKWh) && quantity(value.costUSD);
}

export function isPlan(value: unknown): value is Plan {
  if (!fields(value) || !fields(value.location) || !fields(value.sources) || !Array.isArray(value.hours)) return false;
  const { location, sources, hours, switches } = value;
  return timestamp(value.generatedAt) && droughts.has(value.droughtLevel) && isScenario(value.scenario)
    && text(location.county) && text(location.fips) && text(location.ba) && finite(location.lat) && finite(location.lon)
    && sourceStates.has(sources.noaa) && sourceStates.has(sources.drought) && sourceStates.has(sources.eia)
    && hours.length === 72 && hours.every(isForecastHour)
    && hours.every((hour, index) => index === 0 || Date.parse(hour.time) - Date.parse(hours[index - 1].time) === 3_600_000)
    && validCap(value.dailyCapGal) && isTotals(value.totals) && Array.isArray(switches)
    && switches.every((item) => fields(item) && integer(item.hourIndex) && item.hourIndex > 0 && item.hourIndex < hours.length
      && timestamp(item.time) && modes.has(item.fromMode) && modes.has(item.toMode) && text(item.reasonCode)
      && finite(item.galSavedNext6h) && finite(item.kWhAddedNext6h) && finite(item.costDeltaUSD));
}

export function isLedgerEntry(value: unknown): value is LedgerEntry {
  if (!fields(value) || !fields(value.payload)) return false;
  const { payload } = value;
  return integer(value.id) && timestamp(value.created_at) && eventKinds.has(value.kind) && text(value.actor)
    && (value.reason === null || typeof value.reason === "string") && hash(value.hash) && hash(value.prev_hash)
    && droughts.has(payload.droughtLevel) && validCap(payload.dailyCapGal) && isTotals(payload.totals)
    && Array.isArray(payload.hours) && payload.hours.every(isScheduleHour)
    && (payload.overrideHourIndex === undefined || integer(payload.overrideHourIndex))
    && (payload.overrideMode === undefined || modes.has(payload.overrideMode));
}

function isLedger(value: unknown): value is { entries: LedgerEntry[] } {
  return fields(value) && Array.isArray(value.entries) && value.entries.every(isLedgerEntry);
}

function isStatus(value: unknown): value is PublicStatus {
  return fields(value) && badges.has(value.badge) && (value.currentMode === null || modes.has(value.currentMode))
    && (value.droughtLevel === null || droughts.has(value.droughtLevel)) && quantity(value.todayWaterGal)
    && validCap(value.dailyCapGal) && quantity(value.todayCoolingMWh) && quantity(value.avgRatioGalPerKWh)
    && integer(value.overridesToday) && (value.lastApprovedAt === null || timestamp(value.lastApprovedAt))
    && (value.latestEntryHash === null || hash(value.latestEntryHash));
}

function isExplanation(value: unknown): value is ExplainResult {
  return fields(value) && text(value.headline) && text(value.riskNote) && Array.isArray(value.cards)
    && value.cards.every((card) => fields(card) && integer(card.hourIndex) && card.hourIndex < 72
      && text(card.title) && text(card.explanation) && Array.isArray(card.citations) && card.citations.every(text));
}

function isReport(value: unknown): value is PublicReport {
  return fields(value) && text(value.title) && Array.isArray(value.paragraphs) && value.paragraphs.every(text)
    && Array.isArray(value.keyNumbers) && value.keyNumbers.every((item) => fields(item) && text(item.label) && text(item.value));
}

function isVerification(value: unknown): value is VerifyResult {
  return fields(value) && (value.ok === true ? integer(value.count) : value.ok === false && integer(value.brokenAtId));
}

async function request<T>(url: string, validate: (value: unknown) => value is T, options?: RequestInit) {
  const response = await fetch(url, { ...options, cache: "no-store" });
  if (!response.ok) throw new ApiError(response.status, `Water Watch request failed (${response.status}).`);
  const data: unknown = await response.json().catch(() => undefined);
  if (!validate(data)) throw new ApiError(502, "The service returned an incomplete response.");
  return data;
}

function jsonPost(body: object, signal?: AbortSignal): RequestInit {
  return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal };
}

export const getPlan = (url: string, signal?: AbortSignal) => request(url, isPlan, { signal });
export const getExplanation = (plan: Plan, signal?: AbortSignal) => request("/api/explain", isExplanation, jsonPost({ plan }, signal));
export const getPublicStatus = (signal?: AbortSignal) => request("/api/status", isStatus, { signal });
export const getLedger = async (signal?: AbortSignal) => (await request("/api/ledger", isLedger, { signal })).entries;
export const getPublicReport = (status: PublicStatus, lang: Lang, signal?: AbortSignal) =>
  request("/api/report", isReport, jsonPost({ status, lang }, signal));
export const getLedgerVerification = (signal?: AbortSignal) => request("/api/ledger/verify", isVerification, { signal });
export const writeLedgerEntry = (body: object, signal?: AbortSignal) => request("/api/ledger", isLedgerEntry, jsonPost(body, signal));
