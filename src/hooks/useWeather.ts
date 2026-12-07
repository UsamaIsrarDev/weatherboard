/**
 * useWeather - fetches weather for a city coordinate pair.
 *
 * Behaviour contract:
 *  - Each new city selection cancels the previous in-flight request via
 *    AbortController so stale responses never overwrite fresh data.
 *  - 'aborted' errors are silently swallowed.
 *  - `retry()` re-runs the last request immediately.
 *  - status: 'idle' | 'loading' | 'success' | 'error'
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getWeather } from '../api/getWeather';
import type { AppError, CurrentWeather, DayForecast } from '../types';

// Types

export type WeatherStatus = 'idle' | 'loading' | 'success' | 'error';

export interface WeatherData {
  current: CurrentWeather;
  days: DayForecast[];
  utcOffsetSeconds: number;
  source: 'owm' | 'open-meteo';
}

export interface WeatherState {
  status: WeatherStatus;
  data: WeatherData | null;
  error: AppError | null;
  retry: () => void;
}

export interface CityCoords {
  name: string;
  lat: number;
  lon: number;
}

// Hook

export function useWeather(city: CityCoords | null): WeatherState {
  // A city present on first render means a fetch starts immediately (effect below).
  const [status, setStatus] = useState<WeatherStatus>(city ? 'loading' : 'idle');
  const [data, setData]     = useState<WeatherData | null>(null);
  const [error, setError]   = useState<AppError | null>(null);

  // Keep a stable ref to the last city so retry() can replay it
  const cityRef  = useRef<CityCoords | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async (c: CityCoords) => {
    // Cancel any previous in-flight request
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    const result = await getWeather(c.lat, c.lon, { signal: abortRef.current.signal });

    // Silently ignore stale / cancelled requests
    if (result.error?.kind === 'aborted') return;

    if (result.error) {
      setStatus('error');
      setError(result.error);
      return;
    }

    if (!result.current || !result.forecast) {
      // Shouldn't happen but guard anyway
      setStatus('error');
      setError({ kind: 'unknown', message: 'No data returned.', retryHint: 'Tap Retry.' });
      return;
    }

    setData({
      current: result.current,
      days: result.forecast.days,
      utcOffsetSeconds: result.utcOffsetSeconds ?? 0,
      source: result.forecast.source,
    });
    setStatus('success');
  }, []);

  // React to the selected city changing while rendering (not in an effect), so
  // we never trigger a cascading re-render. A new city starts in 'loading'
  // (the effect below does the fetch); no city goes back to 'idle'.
  const [prevCity, setPrevCity] = useState(city);
  if (city !== prevCity) {
    setPrevCity(city);
    setError(null);
    if (city) {
      setStatus('loading');
    } else {
      setStatus('idle');
      setData(null);
    }
  }

  // Trigger a fresh fetch whenever the city changes
  useEffect(() => {
    if (!city) {
      abortRef.current?.abort();
      return;
    }

    cityRef.current = city;
    void run(city);

    return () => {
      abortRef.current?.abort();
    };
  }, [city, run]);

  const retry = useCallback(() => {
    if (!cityRef.current) return;
    setStatus('loading');
    setError(null);
    void run(cityRef.current);
  }, [run]);

  return { status, data, error, retry };
}