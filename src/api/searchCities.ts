/**
 * City search via GeoDB Cities (RapidAPI), through our own proxy.
 *
 * The browser calls GET /api/cities (see api/cities.ts). The RapidAPI key
 * lives on the server only, so it is never part of the JavaScript bundle.
 *
 * Docs:      https://rapidapi.com/wirefreethought/api/geodb-cities
 * Free tier: 1 req/s, 1 000 req/day — aggressively cached in useCitySearch.
 */
import type { AppError, City } from "../types";
import { noResultsError } from "../types";
import { safeFetch } from "../lib/safeFetch";

const CITIES_URL = "/api/cities";

// Raw response shapes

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

// Public API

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

  // sort and types are fixed by the proxy, the browser only sends what varies.
  const params = new URLSearchParams({
    namePrefix: trimmed,
    limit: String(limit),
  });

  const { data, error } = await safeFetch<GeoDbResponse>(
    `${CITIES_URL}?${params}`,
    { signal },
    "GeoDB Cities",
  );

  if (error) return { error };
  if (!data || data.data.length === 0) return { error: noResultsError(trimmed) };
  return { cities: data.data.map(toCity) };
}

// Mapper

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