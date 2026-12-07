/**
 * useCitySearch - debounced city autocomplete with AbortController and
 * per-query in-memory cache.
 *
 * Behaviour contract:
 * - Minimum 2 characters before firing a request.
 * - 200 ms debounce (results appear within 300 ms of the user pausing).
 * - Each new request cancels the previous in-flight one via AbortController.
 * - Results are cached by normalised query; cache hits are synchronous.
 * - 'aborted' errors are silently swallowed — never surfaced to the user.
 * - `retry()` re-runs the last query immediately, bypassing the debounce.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { searchCities } from "../api/searchCities";
import type { AppError, City } from "../types";

// Types

export type SearchStatus = "idle" | "loading" | "success" | "error";

export interface CitySearchState {
  results: City[];
  status: SearchStatus;
  error: AppError | null;
  retry: () => void;
}

// Cache

// Module-level so it survives re-renders and even hot-reloads in dev.
const cache = new Map<string, City[]>();

function cacheKey(query: string): string {
  return query.trim().toLowerCase();
}

// Hook

const DEBOUNCE_MS = 200;
const MIN_CHARS = 2;

export function useCitySearch(query: string): CitySearchState {
  const [results, setResults] = useState<City[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [error, setError] = useState<AppError | null>(null);

  // Refs that survive re-renders without triggering them
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastQueryRef = useRef<string>("");

  const run = useCallback(async (q: string) => {
    // Cancel any previous request
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    const key = cacheKey(q);
    lastQueryRef.current = q;

    // Synchronous cache hit — no loading flash
    const cached = cache.get(key);
    if (cached) {
      setResults(cached);
      setStatus("success");
      setError(null);
      return;
    }

    setStatus("loading");
    setError(null);

    const { cities, error: fetchError } = await searchCities(q, {
      signal: abortRef.current.signal,
    });

    // Silently ignore aborted requests
    if (fetchError?.kind === "aborted") return;

    if (fetchError) {
      setStatus("error");
      setError(fetchError);
      return;
    }

    const list = cities ?? [];
    cache.set(key, list);
    setResults(list);
    setStatus("success");
    setError(null);
  }, []);

  const trimmed = query.trim();

  // Reset to idle when the user clears the input (or types fewer than
  // MIN_CHARS). Done while rendering instead of inside an effect so it does
  // not cause a cascading re-render; the guard makes it converge in one pass.
  if (
    trimmed.length < MIN_CHARS &&
    (status !== "idle" || results.length > 0 || error !== null)
  ) {
    setResults([]);
    setStatus("idle");
    setError(null);
  }

  // Debounced effect — fires on every query change
  useEffect(() => {
    // Clear previous debounce
    if (debounceRef.current !== null) clearTimeout(debounceRef.current);

    if (trimmed.length < MIN_CHARS) {
      // Cancel any in-flight request; the state itself is reset during render
      abortRef.current?.abort();
      return;
    }

    debounceRef.current = setTimeout(() => {
      void run(trimmed);
    }, DEBOUNCE_MS);

    return () => {
      if (debounceRef.current !== null) clearTimeout(debounceRef.current);
    };
  }, [trimmed, run]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (debounceRef.current !== null) clearTimeout(debounceRef.current);
    };
  }, []);

  const retry = useCallback(() => {
    const q = lastQueryRef.current.trim();
    if (q.length >= MIN_CHARS) {
      // Delete cache entry so we really re-fetch
      cache.delete(cacheKey(q));
      void run(q);
    }
  }, [run]);

  return { results, status, error, retry };
}