/**
 * forecastUtils.ts
 *
 * Groups raw ForecastSlot[] (3-hour OWM or 1-hour Open-Meteo) into daily
 * DayForecast summaries using the CITY's UTC offset, not the browser's.
 *
 * Rules (spec §9):
 *  - Show exactly 5 daily cards starting with today.
 *  - Label the first card "Today"; the rest use short weekday names.
 *  - The first day may be partial (only remaining slots); its min/max covers
 *    only those remaining slots.
 *  - Drop a 6th partial day entirely.
 *  - Never show a day with fewer than 3 slots as a full day.
 *  - For dominant condition, prefer daytime slots (06:00–18:00 city-local).
 */
import type { DayForecast, ForecastSlot, WeatherCondition } from '../types';

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MIN_SLOTS_PER_DAY = 3;
const MAX_DAYS = 5;

/**
 * Convert a Unix-seconds timestamp to a city-local date string YYYY-MM-DD.
 * We shift the UTC epoch by the city's utcOffsetSeconds before extracting
 * the date, so we never rely on the browser's local timezone.
 */
function toLocalDate(utcSeconds: number, utcOffsetSeconds: number): string {
  const localMs = (utcSeconds + utcOffsetSeconds) * 1000;
  const d = new Date(localMs);
  // d.getUTCFullYear/Month/Date give us the shifted values as if it were UTC
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Extract city-local hour (0–23) from a UTC unix-seconds timestamp. */
function toLocalHour(utcSeconds: number, utcOffsetSeconds: number): number {
  const localMs = (utcSeconds + utcOffsetSeconds) * 1000;
  return new Date(localMs).getUTCHours();
}

/** Day-of-week index (0=Sun) from a local date string YYYY-MM-DD. */
function dowFromDateStr(dateStr: string): number {
  // Parse as UTC noon to avoid any DST shift confusion
  return new Date(`${dateStr}T12:00:00Z`).getUTCDay();
}

/**
 * Pick the dominant condition from a list of slots.
 * If any slots fall in daytime (06:00–18:00 local), only those are considered;
 * otherwise fall back to all slots.
 */
function dominantCondition(
  slots: ForecastSlot[],
  utcOffsetSeconds: number,
): { condition: WeatherCondition; description: string } {
  const daytime = slots.filter((s) => {
    const h = toLocalHour(s.timestamp, utcOffsetSeconds);
    return h >= 6 && h < 18;
  });
  const pool = daytime.length > 0 ? daytime : slots;

  // Count occurrences and pick the most frequent
  const counts = new Map<WeatherCondition, number>();
  for (const s of pool) {
    counts.set(s.condition, (counts.get(s.condition) ?? 0) + 1);
  }
  let best: WeatherCondition = 'unknown';
  let bestCount = 0;
  for (const [cond, cnt] of counts) {
    if (cnt > bestCount) { bestCount = cnt; best = cond; }
  }

  // Find a representative description from a daytime slot with that condition
  const rep = pool.find((s) => s.condition === best);
  return { condition: best, description: rep?.description ?? best };
}

export function groupSlotsToDays(
  slots: ForecastSlot[],
  utcOffsetSeconds: number,
): DayForecast[] {
  if (slots.length === 0) return [];

  // Group slots by city-local date
  const byDate = new Map<string, ForecastSlot[]>();
  for (const slot of slots) {
    const date = toLocalDate(slot.timestamp, utcOffsetSeconds);
    if (!byDate.has(date)) byDate.set(date, []);
    byDate.get(date)!.push(slot);
  }

  // Sort dates ascending
  const dates = [...byDate.keys()].sort();

  const days: DayForecast[] = [];

  for (const date of dates) {
    if (days.length >= MAX_DAYS) break;

    const daySlots = byDate.get(date)!;

    // Drop days with too few slots (spec: "never show a day with fewer than
    // 3 slots as a full day"), UNLESS it is the first day (today), which is
    // always partial and always shown.
    if (days.length > 0 && daySlots.length < MIN_SLOTS_PER_DAY) continue;

    const isFirst = days.length === 0;
    const label = isFirst ? 'Today' : SHORT_DAYS[dowFromDateStr(date)];

    const temps = daySlots.map((s) => s.tempC);
    const minTempC = Math.min(...temps);
    const maxTempC = Math.max(...temps);
    const precipMm = daySlots.reduce((sum, s) => sum + s.precipMm, 0);
    const { condition, description } = dominantCondition(daySlots, utcOffsetSeconds);

    days.push({ date, label, minTempC, maxTempC, condition, description, precipMm });
  }

  return days;
}
