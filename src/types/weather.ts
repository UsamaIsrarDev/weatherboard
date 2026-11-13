/** Coordinates returned by city search and consumed by weather APIs. */
export interface Coordinates {
  lat: number;
  lon: number;
}

/** A city result from GeoDB Cities. */
export interface City {
  id: number;
  name: string;
  country: string;       // ISO-3166-1 alpha-2  e.g. "US"
  countryCode: string;
  region: string;
  coordinates: Coordinates;
}

// ─── Condition enum ───────────────────────────────────────────────────────────

/**
 * Normalised weather condition — both OWM and Open-Meteo map into this enum.
 * The display layer uses this to pick icons and labels; raw API codes never
 * reach the UI.
 */
export type WeatherCondition =
  | 'clear'
  | 'clouds'
  | 'rain'
  | 'drizzle'
  | 'thunderstorm'
  | 'snow'
  | 'mist'
  | 'unknown';

// ─── Current weather ──────────────────────────────────────────────────────────

export interface CurrentWeather {
  timestamp: number;        // Unix seconds (UTC)
  tempC: number;
  feelsLikeC: number;
  humidity: number;         // 0-100
  windSpeedMs: number;
  condition: WeatherCondition;
  description: string;      // e.g. "light rain"
  /** true when the observation is in daytime at the city's location */
  isDay: boolean;
  source: 'owm' | 'open-meteo';
}

// ─── Forecast ─────────────────────────────────────────────────────────────────

/** One 3-hour forecast slot (OWM) or 1-hour slot (Open-Meteo), before grouping. */
export interface ForecastSlot {
  timestamp: number;        // Unix seconds (UTC)
  tempC: number;
  condition: WeatherCondition;
  description: string;
  precipMm: number;
  source: 'owm' | 'open-meteo';
}

/** Aggregated daily summary produced from raw slots. */
export interface DayForecast {
  /** Local date string in YYYY-MM-DD (city-local time). */
  date: string;
  label: string;            // "Today", "Mon", "Tue", …
  minTempC: number;
  maxTempC: number;
  condition: WeatherCondition;
  description: string;
  precipMm: number;         // sum for the day
}

export interface Forecast {
  days: DayForecast[];
  source: 'owm' | 'open-meteo';
}

/** Everything needed to render the dashboard for one location. */
export interface WeatherBundle {
  city: City;
  current: CurrentWeather;
  forecast: Forecast;
  /** City's UTC offset in seconds (e.g. +19800 for IST). */
  utcOffsetSeconds: number;
  fetchedAt: number;        // Date.now()
}
