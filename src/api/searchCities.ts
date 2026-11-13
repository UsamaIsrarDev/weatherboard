/**
 * City search via GeoDB Cities (RapidAPI).
 *
 * Docs: https://rapidapi.com/wirefreethought/api/geodb-cities
 * Free tier: 10 req/s, 1 000 req/day.
 *
 * This module is a stub — shape is real, network call is not wired.
 * Replace the TODO comment with the real safeFetch call when ready.
 */
import type { AppError, City } from '../types';
import { noResultsError } from '../types';

const RAPIDAPI_KEY = import.meta.env.VITE_RAPIDAPI_KEY as string;
const RAPIDAPI_HOST = 'wft-geo-db.p.rapidapi.com';
const BASE_URL = `https://${RAPIDAPI_HOST}/v1/geo`;

/** Headers required by every RapidAPI request. */
const rapidHeaders = {
  'x-rapidapi-key': RAPIDAPI_KEY,
  'x-rapidapi-host': RAPIDAPI_HOST,
};

// ─── Raw response shapes ───────────────────────────────────────────────────────

interface GeoDbCity {
  id: number;
  city: string;
  country: string;
  countryCode: string;
  region: string;
  latitude: number;
  longitude: number;
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface SearchCitiesResult {
  cities?: City[];
  error?: AppError;
}

/**
 * Search for cities matching `query`.
 * Returns up to `limit` results (default 5).
 *
 * @stub — returns an empty array until the fetch is wired.
 */
export async function searchCities(
  query: string,
  limit = 5,
): Promise<SearchCitiesResult> {
  if (!query.trim()) return { cities: [] };

  // ── TODO: wire real network call ──────────────────────────────────────────
  // const url = new URL(`${BASE_URL}/cities`);
  // url.searchParams.set('namePrefix', query.trim());
  // url.searchParams.set('limit', String(limit));
  // url.searchParams.set('sort', '-population');
  // url.searchParams.set('types', 'CITY');
  //
  // const { data, error } = await safeFetch<GeoDbResponse>(
  //   url.toString(),
  //   { headers: rapidHeaders },
  //   'GeoDB Cities',
  // );
  // if (error) return { error };
  // if (!data || data.data.length === 0) return { error: noResultsError(query) };
  // return { cities: data.data.map(toCity) };
  // ─────────────────────────────────────────────────────────────────────────

  // Stub: simulate a successful empty response
  console.debug('[stub] searchCities called with:', { query, limit });
  void [BASE_URL, rapidHeaders, noResultsError]; // keep TS happy
  return { cities: [] };
}

// ─── Mapper ───────────────────────────────────────────────────────────────────

function toCity(raw: GeoDbCity): City {
  return {
    id: raw.id,
    name: raw.city,
    country: raw.country,
    countryCode: raw.countryCode,
    region: raw.region,
    coordinates: { lat: raw.latitude, lon: raw.longitude },
  };
}

// Keep linter happy until mapper is used in real call
void toCity;
