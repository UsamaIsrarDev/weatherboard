/**
 * Discriminated union for every failure that can occur in WeatherBoard.
 * Every variant carries a user-facing `message` and a `retryHint`.
 */

export type ErrorKind =
  | "network"
  | "offline"
  | "timeout"
  | "no_results"
  | "rate_limited"
  | "invalid_key"
  | "server"
  | "bad_response"
  | "aborted"
  | "unknown";

export interface AppError {
  kind: ErrorKind;
  /** Short, plain-language message shown directly in the UI. */
  message: string;
  /** One-line action the user can take to fix the issue. */
  retryHint: string;
  /** Original error for console logging - never displayed to the user. */
  cause?: unknown;
}

// --- Factories ---------------------------------------------------------

export function networkError(cause?: unknown): AppError {
  return {
    kind: "network",
    message: "Could not reach the server. Check your connection.",
    retryHint: "Make sure you are online, then tap Retry.",
    cause,
  };
}

export function offlineError(): AppError {
  return {
    kind: "offline",
    message: "You are offline.",
    retryHint: "Reconnect to the internet, then tap Retry.",
  };
}

export function timeoutError(service: string): AppError {
  return {
    kind: "timeout",
    message: `${service} took too long to respond.`,
    retryHint: "Your connection may be slow. Tap Retry in a moment.",
  };
}

export function noResultsError(query: string): AppError {
  return {
    kind: "no_results",
    message: `No cities found for "${query}".`,
    retryHint: "Try a different spelling or a nearby larger city.",
  };
}

export function rateLimitedError(service: string): AppError {
  return {
    kind: "rate_limited",
    message: `${service} request limit reached.`,
    retryHint:
      "Wait a minute, then try again. Daily free-tier quota may be exhausted.",
  };
}

export function invalidKeyError(service: string): AppError {
  return {
    kind: "invalid_key",
    message: `${service} rejected the API key or access.`,
    retryHint:
      "This is a server configuration problem, not something you did. Try again later. If you run this app, check OWM_API_KEY / RAPIDAPI_KEY in the server environment (and the GeoDB Basic plan), then redeploy.",
  };
}

export function serverError(service: string, status: number): AppError {
  return {
    kind: "server",
    message: `${service} is having problems right now (HTTP ${status}).`,
    retryHint:
      "This is not caused by your device. Wait a moment, then tap Retry.",
  };
}

export function badResponseError(service: string, cause?: unknown): AppError {
  return {
    kind: "bad_response",
    message: `${service} sent back data in an unexpected format.`,
    retryHint:
      "Tap Retry. If it keeps happening, the service may be having issues.",
    cause,
  };
}

/** Request was cancelled on purpose (e.g. a newer keystroke). The UI must ignore this. */
export function abortedError(): AppError {
  return {
    kind: "aborted",
    message: "Request cancelled.",
    retryHint: "",
  };
}

export function unknownError(cause?: unknown, detail?: string): AppError {
  return {
    kind: "unknown",
    message: detail ?? "The app ran into an unexpected problem.",
    retryHint:
      "Reload the page. If this keeps happening, check the browser console for details.",
    cause,
  };
}