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

// ─── Current weather ──────────────────────────────────────────────────────────

export interface CurrentWeather {
  timestamp: number;      // Unix seconds (UTC)
  tempC: number;
  feelsLikeC: number;
  humidity: number;       // 0-100
  windSpeedMs: number;
  description: string;   // e.g. "light rain"
  iconCode: string;       // OWM icon code, e.g. "10d"
  source: 'owm' | 'open-meteo';
}

// ─── Forecast ─────────────────────────────────────────────────────────────────

/** One 3-hour forecast slot (OWM free tier) or 1-hour slot (Open-Meteo). */
export interface ForecastSlot {
  timestamp: number;      // Unix seconds (UTC)
  tempC: number;
  description: string;
  iconCode: string;       // OWM code or synthetic code from Open-Meteo WMO
  precipMm: number;       // precipitation in mm
  source: 'owm' | 'open-meteo';
}

export interface Forecast {
  slots: ForecastSlot[];
  source: 'owm' | 'open-meteo';
}

/** Everything needed to render the dashboard for one location. */
export interface WeatherBundle {
  city: City;
  current: CurrentWeather;
  forecast: Forecast;
  fetchedAt: number;      // Date.now() — used for cache freshness checks
}
