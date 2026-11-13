// src/types/index.ts — single import point for all shared types
export type { AppError, ErrorKind } from './errors';
export {
  networkError,
  noResultsError,
  rateLimitedError,
  invalidKeyError,
  unknownError,
} from './errors';

export type {
  Coordinates,
  City,
  CurrentWeather,
  ForecastSlot,
  Forecast,
  WeatherBundle,
} from './weather';
