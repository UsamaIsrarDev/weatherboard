import { useCallback, useMemo, useState } from "react";
import type { SelectedCity } from "../components/CitySearch";
import { safeStorage } from "../lib/safeStorage";

const STORAGE_KEY = "weatherboard:lastCity";

export function parseAndValidateLastCity(
  raw: string | null,
): SelectedCity | null {
  if (!raw) return null;
  try {
    const item = JSON.parse(raw);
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
      return {
        name: item.name.trim(),
        country: item.country.trim(),
        countryCode:
          typeof item.countryCode === "string" ? item.countryCode : "",
        lat: item.lat,
        lon: item.lon,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function useLastCity() {
  const [lastCity, setLastCity] = useState<SelectedCity | null>(() => {
    return parseAndValidateLastCity(safeStorage.get(STORAGE_KEY));
  });

  const saveLastCity = useCallback((city: SelectedCity) => {
    setLastCity(city);
    safeStorage.set(STORAGE_KEY, JSON.stringify(city));
  }, []);

  return useMemo(
    () => ({
      lastCity,
      saveLastCity,
    }),
    [lastCity, saveLastCity],
  );
}
