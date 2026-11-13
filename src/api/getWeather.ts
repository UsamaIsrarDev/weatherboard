/**
 * Weather data via OpenWeatherMap — free-tier endpoints only.
 *
 * Current weather:  GET /data/2.5/weather
 * 5-day/3h forecast: GET /data/2.5/forecast
 *
 * Falls back to Open-Meteo automatically when OWM fails (rate limit or bad key).
 *
 * Docs: https://openweathermap.org/current
 *       https://openweathermap.org/forecast5
 */
import type { AppError, CurrentWeather, Forecast, ForecastSlot } from '../types';
import { networkError, unknownError } from '../types';
import { safeFetch } from '../lib/safeFetch';
import { fetchOpenMeteo } from './openMeteo';

const OWM_KEY = import.meta.env.VITE_OWM_API_KEY as string;
const OWM_BASE = 'https://api.openweathermap.org/data/2.5';

// ─── Raw OWM response shapes (subset) ────────────────────────────────────────

interface OWMWeatherEntry {
  id: number;
  main: string;
  description: string;
  icon: string;
}

interface OWMMain {
  temp: number;
  feels_like: number;
  humidity: number;
}

interface OWMWind {
  speed: number;
}

interface OWMCurrentResponse {
  dt: number;
  main: OWMMain;
  wind: OWMWind;
  weather: OWMWeatherEntry[];
}

interface OWMForecastItem {
  dt: number;
  main: OWMMain;
  weather: OWMWeatherEntry[];
  rain?: { '3h'?: number };
  snow?: { '3h'?: number };
}

interface OWMForecastResponse {
  list: OWMForecastItem[];
}

// ─── Public result type ───────────────────────────────────────────────────────

export interface GetWeatherResult {
  current?: CurrentWeather;
  forecast?: Forecast;
  error?: AppError;
}

/**
 * Primary entry-point for weather data.
 * 1. Tries OpenWeatherMap (free /data/2.5 endpoints).
 * 2. Falls back to Open-Meteo on 401, 403, or 429.
 *
 * @stub — URL construction is production-ready; network calls commented out.
 */
export async function getWeather(
  lat: number,
  lon: number,
): Promise<GetWeatherResult> {
  // ── TODO: uncomment to activate OWM calls ─────────────────────────────────
  // const params = new URLSearchParams({
  //   lat: String(lat), lon: String(lon),
  //   appid: OWM_KEY,
  //   units: 'metric',
  // });
  //
  // const [currentResult, forecastResult] = await Promise.all([
  //   safeFetch<OWMCurrentResponse>(
  //     `${OWM_BASE}/weather?${params}`, {}, 'OpenWeatherMap',
  //   ),
  //   safeFetch<OWMForecastResponse>(
  //     `${OWM_BASE}/forecast?${params}`, {}, 'OpenWeatherMap',
  //   ),
  // ]);
  //
  // // Fall back when OWM rejects the key or rate-limits us
  // const shouldFallback =
  //   (currentResult.error?.kind === 'rate_limited' ||
  //    currentResult.error?.kind === 'invalid_key');
  //
  // if (shouldFallback) {
  //   console.info('[api] OWM unavailable, switching to Open-Meteo fallback');
  //   return fetchOpenMeteo(lat, lon);
  // }
  //
  // if (currentResult.error) return { error: currentResult.error };
  // if (forecastResult.error) return { error: forecastResult.error };
  //
  // return {
  //   current: toCurrentWeather(currentResult.data!),
  //   forecast: toForecast(forecastResult.data!),
  // };
  // ─────────────────────────────────────────────────────────────────────────

  console.debug('[stub] getWeather called with:', { lat, lon });
  void [OWM_BASE, OWM_KEY, networkError, unknownError, safeFetch, fetchOpenMeteo];
  void [toCurrentWeather, toForecast];
  return {};
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

function toCurrentWeather(raw: OWMCurrentResponse): CurrentWeather {
  const w = raw.weather[0];
  return {
    timestamp: raw.dt,
    tempC: raw.main.temp,
    feelsLikeC: raw.main.feels_like,
    humidity: raw.main.humidity,
    windSpeedMs: raw.wind.speed,
    description: w?.description ?? 'unknown',
    iconCode: w?.icon ?? '01d',
    source: 'owm',
  };
}

function toForecast(raw: OWMForecastResponse): Forecast {
  const slots: ForecastSlot[] = raw.list.map((item) => {
    const w = item.weather[0];
    const precip = (item.rain?.['3h'] ?? 0) + (item.snow?.['3h'] ?? 0);
    return {
      timestamp: item.dt,
      tempC: item.main.temp,
      description: w?.description ?? 'unknown',
      iconCode: w?.icon ?? '01d',
      precipMm: precip,
      source: 'owm',
    };
  });
  return { slots, source: 'owm' };
}
