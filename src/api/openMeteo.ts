/**
 * Open-Meteo fallback weather source (no API key required).
 *
 * Docs: https://open-meteo.com/en/docs
 * Free, no key, for non-commercial use.
 *
 * Returns the same shape as getWeather so the UI never needs to know
 * which source provided the data.
 */
import type {
  AppError,
  CurrentWeather,
  Forecast,
  ForecastSlot,
  WeatherCondition,
} from "../types";
import { unknownError } from "../types";
import { safeFetch } from "../lib/safeFetch";
import { groupSlotsToDays } from "./forecastUtils";

const BASE_URL = "https://api.open-meteo.com/v1/forecast";

// ─── Raw response shape ───────────────────────────────────────────────────────

interface OpenMeteoResponse {
  utc_offset_seconds: number;
  current: {
    time: string; // ISO-8601, CITY-local time, no TZ suffix
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number; // m/s (wind_speed_unit=ms)
    weather_code: number; // WMO code
    is_day: number; // 1 = day, 0 = night
  };
  hourly: {
    time: string[]; // ISO-8601, CITY-local time, no TZ suffix
    temperature_2m: number[];
    weather_code: number[];
    precipitation: number[];
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface OpenMeteoResult {
  current?: CurrentWeather;
  forecast?: Forecast;
  utcOffsetSeconds?: number;
  error?: AppError;
}

/**
 * Open-Meteo returns times as city-local strings with no timezone suffix
 * (e.g. "2026-11-13T23:00"). `new Date(str)` would parse that in the BROWSER's
 * timezone, which is wrong for any city outside the viewer's timezone.
 * Instead: read the string as if it were UTC, then subtract the city's UTC
 * offset to get the true unix timestamp (seconds).
 */
function cityLocalToUnix(localIso: string, utcOffsetSeconds: number): number {
  return Math.floor(Date.parse(`${localIso}Z`) / 1000) - utcOffsetSeconds;
}

/**
 * Fetch current conditions + hourly forecast from Open-Meteo.
 * Uses timezone=auto so the server resolves the city's local timezone and
 * returns utc_offset_seconds that we propagate to the caller.
 */
export async function fetchOpenMeteo(
  lat: number,
  lon: number,
  options: { signal?: AbortSignal } = {},
): Promise<OpenMeteoResult> {
  const url = new URL(BASE_URL);
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("timezone", "auto");
  url.searchParams.set(
    "current",
    [
      "temperature_2m",
      "apparent_temperature",
      "relative_humidity_2m",
      "wind_speed_10m",
      "weather_code",
      "is_day",
    ].join(","),
  );
  url.searchParams.set(
    "hourly",
    ["temperature_2m", "weather_code", "precipitation"].join(","),
  );
  url.searchParams.set("forecast_days", "6");
  url.searchParams.set("wind_speed_unit", "ms");

  const { data, error } = await safeFetch<OpenMeteoResponse>(
    url.toString(),
    { signal: options.signal },
    "Open-Meteo",
  );

  if (error) return { error };
  if (!data)
    return { error: unknownError(undefined, "Open-Meteo returned empty body") };

  const utcOffsetSeconds = data.utc_offset_seconds;
  const current = toCurrent(data, utcOffsetSeconds);

  // Open-Meteo hourly data starts at 00:00 city-local today. Keep only the
  // current hour onwards so "Today" covers the remaining slots, like OWM does.
  const currentHourStart = Math.floor(current.timestamp / 3600) * 3600;
  const rawSlots = buildHourlySlots(data, utcOffsetSeconds).filter(
    (s) => s.timestamp >= currentHourStart,
  );

  // Group into daily summaries using the city's UTC offset
  const days = groupSlotsToDays(rawSlots, utcOffsetSeconds);

  return {
    utcOffsetSeconds,
    current,
    forecast: { days, source: "open-meteo" },
  };
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

function toCurrent(
  raw: OpenMeteoResponse,
  utcOffsetSeconds: number,
): CurrentWeather {
  const c = raw.current;
  const code = c.weather_code;
  return {
    timestamp: cityLocalToUnix(c.time, utcOffsetSeconds),
    tempC: c.temperature_2m,
    feelsLikeC: c.apparent_temperature,
    humidity: c.relative_humidity_2m,
    windSpeedMs: c.wind_speed_10m,
    condition: wmoToCondition(code),
    description: wmoDescription(code),
    isDay: c.is_day === 1,
    source: "open-meteo",
  };
}

function buildHourlySlots(
  raw: OpenMeteoResponse,
  utcOffsetSeconds: number,
): ForecastSlot[] {
  const { time, temperature_2m, weather_code, precipitation } = raw.hourly;
  return time.map((t, i) => ({
    timestamp: cityLocalToUnix(t, utcOffsetSeconds),
    tempC: temperature_2m[i],
    condition: wmoToCondition(weather_code[i]),
    description: wmoDescription(weather_code[i]),
    precipMm: precipitation[i] ?? 0,
    source: "open-meteo" as const,
  }));
}

// ─── WMO code helpers ─────────────────────────────────────────────────────────

export function wmoToCondition(code: number): WeatherCondition {
  if (code === 0 || code === 1) return "clear";
  if (code <= 3) return "clouds";
  if (code <= 49) return "mist";
  if (code <= 57) return "drizzle";
  if (code <= 67) return "rain";
  if (code <= 77) return "snow";
  if (code <= 82) return "rain"; // showers
  if (code <= 86) return "snow"; // snow showers
  if (code <= 99) return "thunderstorm";
  return "unknown";
}

export function wmoDescription(code: number): string {
  const map: Record<number, string> = {
    0: "clear sky",
    1: "mainly clear",
    2: "partly cloudy",
    3: "overcast",
    45: "fog",
    48: "depositing rime fog",
    51: "light drizzle",
    53: "moderate drizzle",
    55: "dense drizzle",
    61: "slight rain",
    63: "moderate rain",
    65: "heavy rain",
    71: "slight snow",
    73: "moderate snow",
    75: "heavy snow",
    77: "snow grains",
    80: "slight showers",
    81: "moderate showers",
    82: "violent showers",
    85: "slight snow showers",
    86: "heavy snow showers",
    95: "thunderstorm",
    96: "thunderstorm with hail",
    99: "thunderstorm with heavy hail",
  };
  return map[code] ?? "unknown conditions";
}
