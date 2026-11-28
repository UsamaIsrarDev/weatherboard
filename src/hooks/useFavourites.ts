/**
 * useFavourites - manages favourite cities with localStorage persistence,
 * multi-tab synchronization, and validation.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { safeStorage } from "../lib/safeStorage";

export const MAX_FAVOURITES = 5;
const STORAGE_KEY = "weatherboard:favourites";

export interface Favourite {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  lat: number;
  lon: number;
}

export type AddResult =
  | { ok: true }
  | { ok: false; reason: "limit" | "duplicate" };

export interface AddFavouriteInput {
  name: string;
  country: string;
  countryCode?: string;
  lat: number;
  lon: number;
}

export interface UseFavouritesReturn {
  favourites: Favourite[];
  add: (city: AddFavouriteInput) => AddResult;
  remove: (id: string) => void;
  isFavourite: (lat: number, lon: number) => boolean;
  persistent: boolean;
}

function areFavouritesEqual(a: Favourite[], b: Favourite[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const itemA = a[i];
    const itemB = b[i];
    if (
      itemA.id !== itemB.id ||
      itemA.name !== itemB.name ||
      itemA.country !== itemB.country ||
      itemA.countryCode !== itemB.countryCode ||
      itemA.lat !== itemB.lat ||
      itemA.lon !== itemB.lon
    ) {
      return false;
    }
  }
  return true;
}

export function parseAndValidate(raw: string | null): Favourite[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid: Favourite[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === "object" &&
        typeof item.name === "string" &&
        item.name.trim() !== "" &&
        typeof item.country === "string" &&
        typeof item.lat === "number" &&
        Number.isFinite(item.lat) &&
        typeof item.lon === "number" &&
        Number.isFinite(item.lon)
      ) {
        const lat = item.lat;
        const lon = item.lon;
        const id = `${lat.toFixed(2)},${lon.toFixed(2)}`;
        const countryCode =
          typeof item.countryCode === "string" ? item.countryCode : "";

        if (!valid.some((f) => f.id === id)) {
          valid.push({
            id,
            name: item.name.trim(),
            country: item.country.trim(),
            countryCode,
            lat,
            lon,
          });
        }

        if (valid.length >= MAX_FAVOURITES) break;
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function useFavourites(): UseFavouritesReturn {
  const persistent = useMemo(() => safeStorage.isAvailable(), []);

  const [favourites, setFavourites] = useState<Favourite[]>(() => {
    if (!safeStorage.isAvailable()) return [];
    return parseAndValidate(safeStorage.get(STORAGE_KEY));
  });

  // Sync across tabs via the 'storage' event
  useEffect(() => {
    if (typeof window === "undefined") return;

    function handleStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY) return;
      const next = parseAndValidate(e.newValue);
      setFavourites((prev) => {
        if (areFavouritesEqual(prev, next)) return prev;
        return next;
      });
    }

    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const isFavourite = useCallback(
    (lat: number, lon: number): boolean => {
      if (
        typeof lat !== "number" ||
        typeof lon !== "number" ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lon)
      ) {
        return false;
      }
      const id = `${lat.toFixed(2)},${lon.toFixed(2)}`;
      return favourites.some((f) => f.id === id);
    },
    [favourites],
  );

  const add = useCallback(
    (city: AddFavouriteInput): AddResult => {
      const lat = city.lat;
      const lon = city.lon;
      const id = `${lat.toFixed(2)},${lon.toFixed(2)}`;

      if (favourites.some((f) => f.id === id)) {
        return { ok: false, reason: "duplicate" };
      }

      if (favourites.length >= MAX_FAVOURITES) {
        return { ok: false, reason: "limit" };
      }

      const newFav: Favourite = {
        id,
        name: city.name.trim(),
        country: city.country.trim(),
        countryCode: city.countryCode ?? "",
        lat,
        lon,
      };

      const next = [...favourites, newFav];
      setFavourites(next);
      safeStorage.set(STORAGE_KEY, JSON.stringify(next));

      return { ok: true };
    },
    [favourites],
  );

  const remove = useCallback((id: string) => {
    setFavourites((prev) => {
      if (!prev.some((f) => f.id === id)) return prev;
      const next = prev.filter((f) => f.id !== id);
      safeStorage.set(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return useMemo(
    () => ({
      favourites,
      add,
      remove,
      isFavourite,
      persistent,
    }),
    [favourites, add, remove, isFavourite, persistent],
  );
}
