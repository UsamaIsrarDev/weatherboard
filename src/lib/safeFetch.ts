/**
 * Thin wrapper around fetch that maps failures to typed AppErrors.
 * All API modules use this instead of raw fetch.
 *
 * - Supports a caller AbortSignal (options.signal). A cancelled request returns
 *   an 'aborted' error that the UI must silently ignore.
 * - Adds a timeout so a hung request cannot leave the UI loading forever.
 */
import {
  type AppError,
  abortedError,
  badResponseError,
  invalidKeyError,
  networkError,
  offlineError,
  rateLimitedError,
  serverError,
  timeoutError,
  unknownError,
} from "../types/errors";

export interface FetchResult<T> {
  data?: T;
  error?: AppError;
}

const DEFAULT_TIMEOUT_MS = 8000;

export async function safeFetch<T>(
  url: string,
  options: RequestInit = {},
  serviceName: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<FetchResult<T>> {
  const controller = new AbortController();
  const callerSignal = options.signal ?? undefined;
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const forwardAbort = () => controller.abort();
  if (callerSignal?.aborted) {
    controller.abort();
  } else {
    callerSignal?.addEventListener("abort", forwardAbort, { once: true });
  }

  try {
    let response: Response;

    try {
      response = await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (callerSignal?.aborted) return { error: abortedError() };
      if (timedOut) return { error: timeoutError(serviceName) };
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        return { error: offlineError() };
      }
      return { error: networkError(err) };
    }

    if (response.ok) {
      try {
        const data = (await response.json()) as T;
        return { data };
      } catch (err) {
        if (callerSignal?.aborted) return { error: abortedError() };
        if (timedOut) return { error: timeoutError(serviceName) };
        return { error: badResponseError(serviceName, err) };
      }
    }

    if (response.status === 401 || response.status === 403) {
      return { error: invalidKeyError(serviceName) };
    }
    if (response.status === 429) {
      return { error: rateLimitedError(serviceName) };
    }
    if (response.status >= 500) {
      return { error: serverError(serviceName, response.status) };
    }
    return {
      error: unknownError(
        undefined,
        `${serviceName} could not process the request (HTTP ${response.status}).`,
      ),
    };
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener("abort", forwardAbort);
  }
}
