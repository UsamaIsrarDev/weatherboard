/**
 * Weather data via OpenWeatherMap — free-tier endpoints only.
 *
 * Current weather:    GET /data/2.5/weather
 * 5-day/3h forecast:  GET /data/2.5/forecast
 *
 * Falls back to Open-Meteo automatically when OWM fails with:
 *   rate_limited | invalid_key | server | timeout | bad_response
 * Never falls back when the user is offline or the request was aborted.
 *
 * Docs: https://openweathermap.org/current
 *       https://openweathermap.org/forecast5
 */
import type {
  AppError,
  CurrentWeather,
  ForecastSlot,
  WeatherCondition,
} from "../types";
import { unknownError } from "../types";
import { safeFetch } from "../lib/safeFetch";
import { fetchOpenMeteo } from "./openMeteo";
import { groupSlotsToDays } from "./forecastUtils";

const OWM_KEY = import.meta.env.VITE_OWM_API_KEY as string;
const OWM_BASE = "https://api.openweathermap.org/data/2.5";

// ─── Raw OWM response shapes ──────────────────────────────────────────────────

interface OWMWeatherEntry {
  id: number;
  main: string;
  description: string;
}

interface OWMMain {
  temp: number;
  feels_like: number;
  humidity: number;
}

interface OWMWind {
  speed: number;
}

interface OWMSys {
  sunrise?: number;
  sunset?: number;
}

interface OWMCurrentResponse {
  dt: number;
  main: OWMMain;
  wind: OWMWind;
  weather: OWMWeatherEntry[];
  sys?: OWMSys;
  /** UTC offset in seconds (e.g. +19800 for IST) */
  timezone: number;
}

interface OWMForecastItem {
  dt: number;
  main: OWMMain;
  weather: OWMWeatherEntry[];
  rain?: { "3h"?: number };
  snow?: { "3h"?: number };
}

interface OWMForecastResponse {
  list: OWMForecastItem[];
  city: {
    timezone: number; // UTC offset in seconds
  };
}

// ─── Public result type ───────────────────────────────────────────────────────

export interface GetWeatherResult {
  current?: CurrentWeather;
  forecast?: {
    days: import("../types").DayForecast[];
    source: "owm" | "open-meteo";
  };
  utcOffsetSeconds?: number;
  error?: AppError;
}

// ─── Fallback decision ────────────────────────────────────────────────────────

const FALLBACK_KINDS = new Set<string>([
  "rate_limited",
  "invalid_key",
  "server",
  "timeout",
  "bad_response",
]);

function shouldFallback(err: AppError): boolean {
  return FALLBACK_KINDS.has(err.kind);
}

// ─── Main entry-point ─────────────────────────────────────────────────────────

/**
 * Primary entry-point for weather data.
 * 1. Tries OpenWeatherMap (free /data/2.5 endpoints).
 * 2. Falls back to Open-Meteo on recoverable API failures.
 */
export async function getWeather(
  lat: number,
  lon: number,
  options: { signal?: AbortSignal } = {},
): Promise<GetWeatherResult> {
  const { signal } = options;

  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    appid: OWM_KEY,
    units: "metric",
  });

  const [currentResult, forecastResult] = await Promise.all([
    safeFetch<OWMCurrentResponse>(
      `${OWM_BASE}/weather?${params}`,
      { signal },
      "OpenWeatherMap",
    ),
    safeFetch<OWMForecastResponse>(
      `${OWM_BASE}/forecast?${params}`,
      { signal },
      "OpenWeatherMap",
    ),
  ]);

  // Silently propagate aborted errors — the hook ignores them
  if (
    currentResult.error?.kind === "aborted" ||
    forecastResult.error?.kind === "aborted"
  ) {
    return { error: currentResult.error ?? forecastResult.error };
  }

  // Never fall back when offline
  if (
    currentResult.error?.kind === "offline" ||
    forecastResult.error?.kind === "offline"
  ) {
    return { error: currentResult.error ?? forecastResult.error };
  }

  // Fall back to Open-Meteo on any recoverable OWM failure
  const owmError = currentResult.error ?? forecastResult.error;
  if (owmError && shouldFallback(owmError)) {
    console.info(
      "[api] OWM unavailable (%s), switching to Open-Meteo fallback",
      owmError.kind,
    );
    return fetchOpenMeteo(lat, lon, { signal });
  }

  // Surface any other error (network, unknown, etc.)
  if (currentResult.error) return { error: currentResult.error };
  if (forecastResult.error) return { error: forecastResult.error };

  if (!currentResult.data)
    return {
      error: unknownError(
        undefined,
        "OpenWeatherMap returned empty current response",
      ),
    };
  if (!forecastResult.data)
    return {
      error: unknownError(
        undefined,
        "OpenWeatherMap returned empty forecast response",
      ),
    };

  // The forecast response carries the authoritative timezone offset
  const utcOffsetSeconds = forecastResult.data.city.timezone;

  const rawSlots = toForecastSlots(forecastResult.data);
  const days = groupSlotsToDays(rawSlots, utcOffsetSeconds);

  return {
    utcOffsetSeconds,
    current: toCurrentWeather(currentResult.data, utcOffsetSeconds),
    forecast: { days, source: "owm" },
  };
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

function toCurrentWeather(
  raw: OWMCurrentResponse,
  utcOffsetSeconds: number,
): CurrentWeather {
  const w = raw.weather[0];
  const condition = owmCodeToCondition(w?.id ?? 0);

  // Determine day/night from sunrise/sunset if available, else from local hour
  let isDay = true;
  if (raw.sys?.sunrise != null && raw.sys?.sunset != null) {
    isDay = raw.dt >= raw.sys.sunrise && raw.dt < raw.sys.sunset;
  } else {
    const localHour = new Date(
      (raw.dt + utcOffsetSeconds) * 1000,
    ).getUTCHours();
    isDay = localHour >= 6 && localHour < 20;
  }

  return {
    timestamp: raw.dt,
    tempC: raw.main.temp,
    feelsLikeC: raw.main.feels_like,
    humidity: raw.main.humidity,
    windSpeedMs: raw.wind.speed,
    condition,
    description: w?.description ?? "unknown",
    isDay,
    source: "owm",
  };
}

function toForecastSlots(raw: OWMForecastResponse): ForecastSlot[] {
  return raw.list.map((item) => {
    const w = item.weather[0];
    const precip = (item.rain?.["3h"] ?? 0) + (item.snow?.["3h"] ?? 0);
    return {
      timestamp: item.dt,
      tempC: item.main.temp,
      condition: owmCodeToCondition(w?.id ?? 0),
      description: w?.description ?? "unknown",
      precipMm: precip,
      source: "owm" as const,
    };
  });
}

// ─── OWM condition-code normalisation ────────────────────────────────────────
// OWM weather IDs: https://openweathermap.org/weather-conditions

export function owmCodeToCondition(id: number): WeatherCondition {
  if (id >= 200 && id < 300) return "thunderstorm";
  if (id >= 300 && id < 400) return "drizzle";
  if (id >= 500 && id < 600) return "rain";
  if (id >= 600 && id < 700) return "snow";
  if (id >= 700 && id < 800) return "mist";
  if (id === 800) return "clear";
  if (id > 800 && id < 900) return "clouds";
  return "unknown";
}
