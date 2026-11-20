// Shared helpers for the live data sources. Owner: Isa.
// Every feed uses an 8 second timeout and a 15 minute in-memory cache (PLAN.md section 8).
import type { SourceStatus } from "@/lib/types";

export const FETCH_TIMEOUT_MS = 8_000;
const CACHE_TTL_MS = 15 * 60 * 1000;
const HOUR_MS = 3_600_000;

export interface SourceResult<T> {
  data: T;
  status: SourceStatus;
}

const cache = new Map<string, { at: number; value: unknown }>();

/** Cache successful loads only. A failed load throws and is never cached. */
export async function cached<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value as T;
  const value = await loader();
  cache.set(key, { at: Date.now(), value });
  return value;
}

/**
 * GET JSON with an 8 second timeout. Thrown errors never contain the URL,
 * because the EIA URL carries the API key.
 */
export async function fetchJson(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const res = await fetch(url, {
    headers: { Accept: "application/json", ...headers },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

/** Start of the hour (epoch ms) for a Date or an ISO string with an offset. */
export function hourEpoch(t: Date | string): number {
  const ms = typeof t === "string" ? Date.parse(t) : t.getTime();
  return Math.floor(ms / HOUR_MS);
}

/** ISO string in Charlotte local time with offset, e.g. "2026-11-20T12:00:00-05:00". */
export function charlotteIso(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    timeZoneName: "longOffset",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const offset = get("timeZoneName").replace("GMT", "") || "+00:00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:00:00${offset}`;
}

/** The next `count` hour starts in Charlotte local time, beginning with the current hour. */
export function nextHourTimes(count: number, from: Date = new Date()): string[] {
  const start = Math.floor(from.getTime() / HOUR_MS) * HOUR_MS;
  return Array.from({ length: count }, (_, i) => charlotteIso(new Date(start + i * HOUR_MS)));
}

/** Local hour of day (0 to 23) read straight from a Charlotte local ISO string. */
export function localHour(time: string): number {
  return Number(time.slice(11, 13));
}
