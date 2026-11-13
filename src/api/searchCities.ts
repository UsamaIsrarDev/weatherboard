/**
 * City search via GeoDB Cities (RapidAPI).
 *
 * Docs:      https://rapidapi.com/wirefreethought/api/geodb-cities
 * Endpoint:  GET /v1/geo/cities
 * Free tier: 10 req/s, 1 000 req/day — aggressively cached in useCitySearch.
 */
import type { AppError, City } from "../types";
import { noResultsError } from "../types";
import { safeFetch } from "../lib/safeFetch";

const RAPIDAPI_KEY = import.meta.env.VITE_RAPIDAPI_KEY as string;
const RAPIDAPI_HOST = "wft-geo-db.p.rapidapi.com";
const BASE_URL = `https://${RAPIDAPI_HOST}/v1/geo`;

const rapidHeaders = {
  "x-rapidapi-key": RAPIDAPI_KEY,
  "x-rapidapi-host": RAPIDAPI_HOST,
};

// ─── Raw response shapes ──────────────────────────────────────────────────────

interface GeoDbCity {
  id: number;
  city: string;
  country: string;
  countryCode: string;
  region: string;
  latitude: number;
  longitude: number;
}

interface GeoDbResponse {
  data: GeoDbCity[];
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface SearchOptions {
  signal?: AbortSignal;
  limit?: number;
}

export interface SearchCitiesResult {
  cities?: City[];
  error?: AppError;
}

export async function searchCities(
  query: string,
  { signal, limit = 5 }: SearchOptions = {},
): Promise<SearchCitiesResult> {
  const trimmed = query.trim();
  if (!trimmed) return { cities: [] };

  const url = new URL(`${BASE_URL}/cities`);
  url.searchParams.set("namePrefix", trimmed);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("sort", "-population");
  url.searchParams.set("types", "CITY");

  const { data, error } = await safeFetch<GeoDbResponse>(
    url.toString(),
    { headers: rapidHeaders, signal },
    "GeoDB Cities",
  );

  if (error) return { error };
  if (!data || data.data.length === 0) return { error: noResultsError(trimmed) };
  return { cities: data.data.map(toCity) };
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
