// NOAA hourly forecast for Charlotte, PLAN.md section 8. Owner: Isa.
import { cached, fetchJson, isRecord, nextHourTimes, type SourceResult } from "./util";

export interface WeatherHour {
  time: string; // ISO, start of the hour, Charlotte local time
  dryBulbF: number;
  humidityPct: number;
}

const POINTS_URL = "https://api.weather.gov/points/35.2271,-80.8431";
// NWS asks for contact info in the User-Agent.
const HEADERS = { "User-Agent": "(WaterWatch hackathon, irizvi1@umbc.edu)" };
const HOURS = 72;

/** Backup data: a mild November day-night cycle, so the plan still renders. Not real weather. */
export function fallbackWeather(): WeatherHour[] {
  return nextHourTimes(HOURS).map((time) => {
    const hour = Number(time.slice(11, 13));
    const wave = Math.sin(((hour - 9) / 24) * 2 * Math.PI); // peaks at 3 PM
    return {
      time,
      dryBulbF: Math.round(52 + 12 * wave),
      humidityPct: Math.round(65 - 20 * wave),
    };
  });
}

async function loadLive(): Promise<WeatherHour[]> {
  const points = await fetchJson(POINTS_URL, HEADERS);
  const forecastUrl = isRecord(points) && isRecord(points.properties) ? points.properties.forecastHourly : null;
  if (typeof forecastUrl !== "string" || !forecastUrl.startsWith("https://api.weather.gov/")) {
    throw new Error("NOAA points response missing forecastHourly");
  }

  const forecast = await fetchJson(forecastUrl, HEADERS);
  const periods = isRecord(forecast) && isRecord(forecast.properties) ? forecast.properties.periods : null;
  if (!Array.isArray(periods) || periods.length < HOURS) throw new Error("NOAA returned too few periods");

  const hours = periods.slice(0, HOURS).map((p: unknown) => {
    if (!isRecord(p) || typeof p.startTime !== "string" || typeof p.temperature !== "number") {
      throw new Error("NOAA period malformed");
    }
    const tempF = p.temperatureUnit === "C" ? (p.temperature * 9) / 5 + 32 : p.temperature;
    const rh = isRecord(p.relativeHumidity) ? p.relativeHumidity.value : null;
    return { time: p.startTime, dryBulbF: tempF, humidityPct: typeof rh === "number" ? rh : null };
  });

  // Fill an occasional missing humidity from the nearest hour that has one.
  const known = hours.map((h, i) => (h.humidityPct === null ? -1 : i)).filter((i) => i >= 0);
  if (known.length === 0) throw new Error("NOAA humidity missing");
  return hours.map((h, i) => {
    let humidity = h.humidityPct;
    if (humidity === null) {
      const nearest = known.reduce((best, j) => (Math.abs(j - i) < Math.abs(best - i) ? j : best));
      humidity = hours[nearest].humidityPct as number;
    }
    return { time: h.time, dryBulbF: h.dryBulbF, humidityPct: Math.min(100, Math.max(0, humidity)) };
  });
}

export async function getNoaaForecast(): Promise<SourceResult<WeatherHour[]>> {
  try {
    return { data: await cached("noaa", loadLive), status: "live" };
  } catch {
    return { data: fallbackWeather(), status: "fallback" };
  }
}
