// src/types/index.ts — single import point for all shared types
export type { AppError, ErrorKind } from './errors';
export {
  networkError,
  offlineError,
  noResultsError,
  rateLimitedError,
  invalidKeyError,
  serverError,
  badResponseError,
  abortedError,
  unknownError,
} from './errors';

export type {
  Coordinates,
  City,
  WeatherCondition,
  CurrentWeather,
  ForecastSlot,
  DayForecast,
  Forecast,
  WeatherBundle,
} from './weather';
