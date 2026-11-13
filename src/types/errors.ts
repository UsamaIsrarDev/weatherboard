/**
 * Discriminated union for every failure that can occur in WeatherBoard.
 * Every variant carries a user-facing `message` and a `retryHint`.
 */

export type ErrorKind =
  | 'network'
  | 'no_results'
  | 'rate_limited'
  | 'invalid_key'
  | 'unknown';

export interface AppError {
  kind: ErrorKind;
  /** Short, plain-language message shown directly in the UI. */
  message: string;
  /** One-line action the user can take to fix the issue. */
  retryHint: string;
  /** Original error for console logging — never displayed to the user. */
  cause?: unknown;
}

// ─── Factories ────────────────────────────────────────────────────────────────

export function networkError(cause?: unknown): AppError {
  return {
    kind: 'network',
    message: 'Could not reach the server. Check your connection.',
    retryHint: 'Make sure you are online, then tap Retry.',
    cause,
  };
}

export function noResultsError(query: string): AppError {
  return {
    kind: 'no_results',
    message: `No cities found for "${query}".`,
    retryHint: 'Try a different spelling or a nearby larger city.',
  };
}

export function rateLimitedError(service: string): AppError {
  return {
    kind: 'rate_limited',
    message: `${service} request limit reached.`,
    retryHint: 'Wait a minute, then try again. Daily free-tier quota may be exhausted.',
  };
}

export function invalidKeyError(service: string): AppError {
  return {
    kind: 'invalid_key',
    message: `${service} rejected the API key.`,
    retryHint: 'Check that VITE_OWM_API_KEY / VITE_RAPIDAPI_KEY are set correctly in your .env file.',
  };
}

export function unknownError(cause?: unknown): AppError {
  return {
    kind: 'unknown',
    message: 'An unexpected error occurred.',
    retryHint: 'Reload the page. If this keeps happening, check the browser console for details.',
    cause,
  };
}
