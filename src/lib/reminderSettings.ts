/**
 * reminderSettings — client-side storage, validation, Cache API mirroring,
 * and due-date logic for daily weather reminders.
 */
import { safeStorage } from "./safeStorage";

export interface ReminderCity {
  name: string;
  country: string;
  lat: number;
  lon: number;
}

export interface ReminderSettings {
  enabled: boolean;
  time: string; // "HH:MM" (24-hour format)
  city: ReminderCity | null;
  lastShownDate: string | null; // "YYYY-MM-DD"
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: false,
  time: "08:00",
  city: null,
  lastShownDate: null,
};

export const REMINDER_STORAGE_KEY = "weatherboard:reminder";
export const REMINDER_CACHE_NAME = "weatherboard-settings";
export const REMINDER_CACHE_KEY = "/__reminder-settings";

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getLocalTimeString(date: Date = new Date()): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function parseAndValidate(raw: string | null): ReminderSettings {
  if (!raw) return { ...DEFAULT_REMINDER_SETTINGS };
  try {
    const item = JSON.parse(raw);
    if (!item || typeof item !== "object") {
      return { ...DEFAULT_REMINDER_SETTINGS };
    }

    if (typeof item.enabled !== "boolean") {
      return { ...DEFAULT_REMINDER_SETTINGS };
    }

    if (
      typeof item.time !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)
    ) {
      return { ...DEFAULT_REMINDER_SETTINGS };
    }

    let city: ReminderCity | null = null;
    if (item.city !== null) {
      if (
        !item.city ||
        typeof item.city !== "object" ||
        typeof item.city.name !== "string" ||
        item.city.name.trim() === "" ||
        typeof item.city.country !== "string" ||
        typeof item.city.lat !== "number" ||
        !Number.isFinite(item.city.lat) ||
        typeof item.city.lon !== "number" ||
        !Number.isFinite(item.city.lon)
      ) {
        return { ...DEFAULT_REMINDER_SETTINGS };
      }
      city = {
        name: item.city.name.trim(),
        country: item.city.country.trim(),
        lat: item.city.lat,
        lon: item.city.lon,
      };
    }

    let lastShownDate: string | null = null;
    if (item.lastShownDate !== null) {
      if (
        typeof item.lastShownDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(item.lastShownDate)
      ) {
        return { ...DEFAULT_REMINDER_SETTINGS };
      }
      lastShownDate = item.lastShownDate;
    }

    return {
      enabled: item.enabled,
      time: item.time,
      city,
      lastShownDate,
    };
  } catch {
    return { ...DEFAULT_REMINDER_SETTINGS };
  }
}

export function load(): ReminderSettings {
  return parseAndValidate(safeStorage.get(REMINDER_STORAGE_KEY));
}

export function save(settings: ReminderSettings): void {
  safeStorage.set(REMINDER_STORAGE_KEY, JSON.stringify(settings));
}

export async function mirrorToServiceWorker(
  settings: ReminderSettings,
): Promise<void> {
  try {
    if (typeof window === "undefined" || !("caches" in window)) return;
    const cache = await window.caches.open(REMINDER_CACHE_NAME);
    const response = new Response(JSON.stringify(settings), {
      headers: { "Content-Type": "application/json" },
    });
    await cache.put(REMINDER_CACHE_KEY, response);
  } catch {
    // never throw
  }
}

export async function readFromServiceWorkerCache(): Promise<ReminderSettings | null> {
  try {
    if (typeof window === "undefined" || !("caches" in window)) return null;
    const cache = await window.caches.open(REMINDER_CACHE_NAME);
    const response = await cache.match(REMINDER_CACHE_KEY);
    if (!response) return null;
    const text = await response.text();
    return parseAndValidate(text);
  } catch {
    return null;
  }
}

export function isDue(now: Date, settings: ReminderSettings): boolean {
  if (!settings.enabled || !settings.city || !settings.time) {
    return false;
  }
  const today = getLocalDateString(now);
  if (settings.lastShownDate === today) {
    return false;
  }
  const currentTime = getLocalTimeString(now);
  return currentTime >= settings.time;
}
