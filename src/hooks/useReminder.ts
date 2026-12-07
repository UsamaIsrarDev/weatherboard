/**
 * useReminder - hook managing daily weather reminder lifecycle,
 * notification permissions, periodic sync registration, and in-page scheduler.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReminderCity, ReminderSettings } from "../lib/reminderSettings";
import {
  getLocalDateString,
  isDue,
  load,
  mirrorToServiceWorker,
  readFromServiceWorkerCache,
  save,
} from "../lib/reminderSettings";

export interface ReminderSupport {
  notifications: boolean;
  serviceWorker: boolean;
  periodicSync: boolean;
}

export type ReminderPermission =
  | "default"
  | "granted"
  | "denied"
  | "unsupported";

export interface UseReminderReturn {
  support: ReminderSupport;
  permission: ReminderPermission;
  settings: ReminderSettings;
  enable: () => Promise<void>;
  disable: () => Promise<void>;
  saveSettings: (newSettings: ReminderSettings) => Promise<void>;
  sendTest: () => Promise<void>;
  error: string | null;
}

// NOTE: public/sw-reminder.js has its own copy of this function (a service
// worker file in public/ cannot import from the bundle). reminderCodeText.test.ts
// fails if the two copies ever disagree.
export function getWeatherDesc(code: number): string {
  if (code === 0) return "clear sky";
  if (code === 1) return "mainly clear";
  if (code === 2) return "few clouds";
  if (code === 3) return "overcast";
  if (code >= 45 && code <= 48) return "foggy";
  if (code >= 51 && code <= 55) return "drizzle";
  if (code >= 61 && code <= 65) return "rain";
  if (code >= 71 && code <= 77) return "snow";
  if (code >= 80 && code <= 82) return "rain showers";
  if (code >= 85 && code <= 86) return "snow showers";
  if (code >= 95) return "thunderstorm";
  return "few clouds";
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// The in-page scheduler only fires shortly AFTER the chosen time. Without this
// window, simply opening the app at 3 PM would pop a "morning" notification.
const FIRE_WINDOW_MINUTES = 15;

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function minutesOfDay(now: Date): number {
  return now.getHours() * 60 + now.getMinutes();
}

/** True when the reminder time has already passed today (user's local time). */
export function hasPassedToday(time: string, now: Date): boolean {
  return TIME_RE.test(time) && minutesOfDay(now) >= toMinutes(time);
}

/** True during the grace window right after the reminder time. */
export function isWithinFireWindow(time: string, now: Date): boolean {
  if (!TIME_RE.test(time)) return false;
  const diff = minutesOfDay(now) - toMinutes(time);
  return diff >= 0 && diff < FIRE_WINDOW_MINUTES;
}

/**
 * After enabling or changing the time, the first reminder must be the NEXT
 * occurrence of that time, not "right now". If today's time already passed,
 * mark today as done so nothing fires until tomorrow.
 */
export function scheduleFromNow(
  settings: ReminderSettings,
  now: Date = new Date(),
): ReminderSettings {
  return {
    ...settings,
    lastShownDate: hasPassedToday(settings.time, now)
      ? getLocalDateString(now)
      : null,
  };
}

async function showDailyReminderNotification(
  city: ReminderCity,
  todayStr: string,
) {
  const cityName = city.name || "your city";
  let body = `Check today's weather in ${cityName}`;

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      city.lat,
    )}&longitude=${encodeURIComponent(
      city.lon,
    )}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (data?.current && typeof data.current.temperature_2m === "number") {
        const curTemp = Math.round(data.current.temperature_2m);
        const desc = getWeatherDesc(data.current.weather_code);
        let summary = `${curTemp}°C, ${desc}.`;
        if (
          Array.isArray(data.daily?.temperature_2m_max) &&
          Array.isArray(data.daily?.temperature_2m_min) &&
          typeof data.daily.temperature_2m_max[0] === "number" &&
          typeof data.daily.temperature_2m_min[0] === "number"
        ) {
          const high = Math.round(data.daily.temperature_2m_max[0]);
          const low = Math.round(data.daily.temperature_2m_min[0]);
          summary += ` High ${high}°, low ${low}°.`;
        }
        body = summary;
      }
    }
  } catch {
    // If the fetch fails, still show "Check today's weather in {city}"
    body = `Check today's weather in ${cityName}`;
  }

  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(`Weather in ${cityName}`, {
        body,
        tag: `weatherboard-daily-${todayStr}`,
        icon: "/pwa-192x192.png",
        badge: "/favicon.svg",
      });
    } catch {
      // never throw
    }
  }
}

export function useReminder(
  currentCity: ReminderCity | null,
): UseReminderReturn {
  const support = useMemo<ReminderSupport>(() => {
    const notifications =
      typeof window !== "undefined" && "Notification" in window;
    const serviceWorker =
      typeof navigator !== "undefined" && "serviceWorker" in navigator;
    const periodicSync =
      typeof window !== "undefined" &&
      "ServiceWorkerRegistration" in window &&
      "periodicSync" in ServiceWorkerRegistration.prototype;
    return { notifications, serviceWorker, periodicSync };
  }, []);

  const [permission, setPermission] = useState<ReminderPermission>(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }
    return Notification.permission;
  });

  const [settings, setSettings] = useState<ReminderSettings>(() => load());
  const [error, setError] = useState<string | null>(null);

  const settingsRef = useRef(settings);
  const currentCityRef = useRef(currentCity);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    currentCityRef.current = currentCity;
  }, [currentCity]);

  // Sync cache settings on mount in case service worker ran while tab was closed
  useEffect(() => {
    let mounted = true;
    readFromServiceWorkerCache().then((cached) => {
      if (!mounted || !cached) return;
      setSettings((prev) => {
        if (
          cached.lastShownDate &&
          cached.lastShownDate !== prev.lastShownDate
        ) {
          const next = { ...prev, lastShownDate: cached.lastShownDate };
          save(next);
          return next;
        }
        return prev;
      });
    });
    return () => {
      mounted = false;
    };
  }, []);

  const enable = useCallback(async () => {
    setError(null);
    if (!support.notifications || !support.serviceWorker) {
      setError("Reminders are not supported in this browser.");
      return;
    }

    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);

      if (perm !== "granted") {
        if (perm === "denied") {
          setError(
            "Notifications are blocked for this site. You can allow them in your browser's site settings; the rest of the app keeps working.",
          );
        }
        return;
      }

      const cityToUse =
        settingsRef.current.city ??
        (currentCityRef.current
          ? {
              name: currentCityRef.current.name,
              country: currentCityRef.current.country,
              lat: currentCityRef.current.lat,
              lon: currentCityRef.current.lon,
            }
          : null);

      const nextSettings: ReminderSettings = scheduleFromNow({
        ...settingsRef.current,
        enabled: true,
        city: cityToUse,
      });

      setSettings(nextSettings);
      save(nextSettings);
      await mirrorToServiceWorker(nextSettings);

      try {
        if ("serviceWorker" in navigator) {
          const reg = await navigator.serviceWorker.ready;
          if ("periodicSync" in reg) {
            // @ts-expect-error periodicSync is not in standard DOM types
            await reg.periodicSync.register("weatherboard-daily", {
              minInterval: 60 * 60 * 1000,
            });
          }
        }
      } catch {
        // Periodic sync can fail if not installed/eligible; do not throw
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to enable notifications.",
      );
    }
  }, [support.notifications, support.serviceWorker]);

  const disable = useCallback(async () => {
    setError(null);
    try {
      const nextSettings: ReminderSettings = {
        ...settingsRef.current,
        enabled: false,
      };
      setSettings(nextSettings);
      save(nextSettings);
      await mirrorToServiceWorker(nextSettings);

      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        try {
          const reg = await navigator.serviceWorker.ready;
          if ("periodicSync" in reg) {
            // @ts-expect-error periodicSync is not in standard DOM types
            await reg.periodicSync.unregister("weatherboard-daily");
          }
        } catch {
          // ignore
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to disable reminders.",
      );
    }
  }, []);

  const saveSettings = useCallback(
    async (newSettings: ReminderSettings) => {
      setError(null);
      try {
        // A changed time restarts the schedule from the next occurrence.
        const next =
          newSettings.enabled && newSettings.time !== settingsRef.current.time
            ? scheduleFromNow(newSettings)
            : newSettings;
        setSettings(next);
        save(next);
        await mirrorToServiceWorker(next);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to save settings.",
        );
      }
    },
    [],
  );

  const sendTest = useCallback(async () => {
    setError(null);
    try {
      if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
        setError("Service worker is not supported in this browser.");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const city = settingsRef.current.city ?? currentCityRef.current;
      const cityName = city?.name ?? "your selected city";
      await reg.showNotification("WeatherBoard test", {
        body: `Weather reminders will be sent for ${cityName}.`,
        icon: "/pwa-192x192.png",
        badge: "/favicon.svg",
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to send test notification.",
      );
    }
  }, []);

  // In-page scheduler while the app is open: runs every 30 seconds
  useEffect(() => {
    let isChecking = false;

    const checkDue = async () => {
      if (isChecking) return;
      isChecking = true;
      try {
        const cur = settingsRef.current;
        const now = new Date();
        if (!isDue(now, cur) || !cur.city || !isWithinFireWindow(cur.time, now)) {
          return;
        }
        const todayStr = getLocalDateString(new Date());
        await showDailyReminderNotification(cur.city, todayStr);

        const updated: ReminderSettings = {
          ...cur,
          lastShownDate: todayStr,
        };
        setSettings(updated);
        save(updated);
        await mirrorToServiceWorker(updated);
      } catch {
        // never throw
      } finally {
        isChecking = false;
      }
    };

    void checkDue();
    const intervalId = window.setInterval(checkDue, 30 * 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  return useMemo(
    () => ({
      support,
      permission,
      settings,
      enable,
      disable,
      saveSettings,
      sendTest,
      error,
    }),
    [
      support,
      permission,
      settings,
      enable,
      disable,
      saveSettings,
      sendTest,
      error,
    ],
  );
}