/**
 * Thin wrapper around fetch that maps HTTP status codes → typed AppErrors.
 * All API modules use this instead of raw fetch.
 */
import {
  type AppError,
  invalidKeyError,
  networkError,
  rateLimitedError,
  unknownError,
} from '../types';

export interface FetchResult<T> {
  data?: T;
  error?: AppError;
}

export async function safeFetch<T>(
  url: string,
  options: RequestInit = {},
  serviceName: string,
): Promise<FetchResult<T>> {
  let response: Response;

  try {
    response = await fetch(url, options);
  } catch (err) {
    // Thrown when there is no network at all (TypeError: Failed to fetch)
    return { error: networkError(err) };
  }

  if (response.ok) {
    try {
      const data = (await response.json()) as T;
      return { data };
    } catch (err) {
      return { error: unknownError(err) };
    }
  }

  // Map well-known HTTP status codes to typed errors
  switch (response.status) {
    case 401:
    case 403:
      return { error: invalidKeyError(serviceName) };
    case 429:
      return { error: rateLimitedError(serviceName) };
    default:
      return {
        error: unknownError(
          `${serviceName} responded with HTTP ${response.status}`,
        ),
      };
  }
}
