/**
 * Open-Meteo fallback weather source (no API key required).
 *
 * Docs: https://open-meteo.com/en/docs
 * Free, no key, no rate limits for non-commercial use.
 *
 * WMO weather code → synthetic OWM-style icon mapping lives here so the UI
 * never needs to know which source provided the data.
 */
import type { AppError, CurrentWeather, Forecast, ForecastSlot } from '../types';
import { networkError, unknownError } from '../types';
import { safeFetch } from '../lib/safeFetch';

const BASE_URL = 'https://api.open-meteo.com/v1/forecast';

// ─── Raw response shape (subset we use) ──────────────────────────────────────

interface OpenMeteoResponse {
  current: {
    time: string;                   // ISO-8601
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    wind_speed_10m: number;
    weather_code: number;           // WMO code
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
    precipitation: number[];
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface OpenMeteoResult {
  current?: CurrentWeather;
  forecast?: Forecast;
  error?: AppError;
}

/**
 * Fetch current conditions + hourly forecast from Open-Meteo.
 * Returns 5 days × 24 hourly slots (120 entries), trimmed to match OWM cadence.
 *
 * @stub — URL and params are production-ready; network call will work once wired.
 */
export async function fetchOpenMeteo(
  lat: number,
  lon: number,
): Promise<OpenMeteoResult> {
  // ── TODO: uncomment to activate ───────────────────────────────────────────
  // const url = new URL(BASE_URL);
  // url.searchParams.set('latitude', String(lat));
  // url.searchParams.set('longitude', String(lon));
  // url.searchParams.set('current', [
  //   'temperature_2m', 'apparent_temperature',
  //   'relative_humidity_2m', 'wind_speed_10m', 'weather_code',
  // ].join(','));
  // url.searchParams.set('hourly', [
  //   'temperature_2m', 'weather_code', 'precipitation',
  // ].join(','));
  // url.searchParams.set('forecast_days', '5');
  // url.searchParams.set('wind_speed_unit', 'ms');
  //
  // const { data, error } = await safeFetch<OpenMeteoResponse>(
  //   url.toString(), {}, 'Open-Meteo',
  // );
  // if (error) return { error };
  // if (!data) return { error: unknownError('Open-Meteo returned empty body') };
  //
  // return {
  //   current: toCurrent(data),
  //   forecast: toForecast(data),
  // };
  // ─────────────────────────────────────────────────────────────────────────

  console.debug('[stub] fetchOpenMeteo called with:', { lat, lon });
  void [BASE_URL, networkError, unknownError, safeFetch, toCurrent, toForecast];
  return {};
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

function toCurrent(raw: OpenMeteoResponse): CurrentWeather {
  const c = raw.current;
  const code = c.weather_code;
  return {
    timestamp: Math.floor(new Date(c.time).getTime() / 1000),
    tempC: c.temperature_2m,
    feelsLikeC: c.apparent_temperature,
    humidity: c.relative_humidity_2m,
    windSpeedMs: c.wind_speed_10m,
    description: wmoDescription(code),
    iconCode: wmoToIconCode(code, true),
    source: 'open-meteo',
  };
}

function toForecast(raw: OpenMeteoResponse): Forecast {
  const { time, temperature_2m, weather_code, precipitation } = raw.hourly;
  const slots: ForecastSlot[] = time.map((t, i) => ({
    timestamp: Math.floor(new Date(t).getTime() / 1000),
    tempC: temperature_2m[i],
    description: wmoDescription(weather_code[i]),
    iconCode: wmoToIconCode(weather_code[i], isDay(t)),
    precipMm: precipitation[i],
    source: 'open-meteo',
  }));
  return { slots, source: 'open-meteo' };
}

function isDay(isoTime: string): boolean {
  const h = new Date(isoTime).getHours();
  return h >= 6 && h < 20;
}

// ─── WMO code helpers ─────────────────────────────────────────────────────────

/**
 * Maps WMO weather interpretation codes to OWM-compatible icon codes.
 * This lets the UI use a single icon set regardless of data source.
 * https://open-meteo.com/en/docs#weathervariables
 */
function wmoToIconCode(code: number, day: boolean): string {
  const suffix = day ? 'd' : 'n';
  if (code === 0) return `01${suffix}`;                    // clear sky
  if (code <= 2) return `02${suffix}`;                     // partly cloudy
  if (code === 3) return `04${suffix}`;                    // overcast
  if (code <= 49) return `50${suffix}`;                    // fog/mist
  if (code <= 57) return `09${suffix}`;                    // drizzle
  if (code <= 67) return `10${suffix}`;                    // rain
  if (code <= 77) return `13${suffix}`;                    // snow
  if (code <= 82) return `09${suffix}`;                    // showers
  if (code <= 86) return `13${suffix}`;                    // snow showers
  if (code <= 99) return `11${suffix}`;                    // thunderstorm
  return `50${suffix}`;
}

function wmoDescription(code: number): string {
  const map: Record<number, string> = {
    0: 'clear sky', 1: 'mainly clear', 2: 'partly cloudy', 3: 'overcast',
    45: 'fog', 48: 'depositing rime fog',
    51: 'light drizzle', 53: 'moderate drizzle', 55: 'dense drizzle',
    61: 'slight rain', 63: 'moderate rain', 65: 'heavy rain',
    71: 'slight snow', 73: 'moderate snow', 75: 'heavy snow', 77: 'snow grains',
    80: 'slight showers', 81: 'moderate showers', 82: 'violent showers',
    85: 'slight snow showers', 86: 'heavy snow showers',
    95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with heavy hail',
  };
  return map[code] ?? 'unknown conditions';
}
