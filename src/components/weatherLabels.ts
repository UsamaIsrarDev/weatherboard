/**
 * weatherLabels.ts
 *
 * Screen-reader text for weather conditions. Lives next to weatherIcons.tsx
 * (and not inside it) so that file only exports components, which keeps
 * Fast Refresh working.
 */
import type { WeatherCondition } from '../types';

/** Screen-reader label for a condition */
export function conditionLabel(condition: WeatherCondition, isDay = true): string {
  const labels: Record<WeatherCondition, string> = {
    clear: isDay ? 'Clear sky' : 'Clear night',
    clouds: 'Cloudy',
    rain: 'Rain',
    drizzle: 'Drizzle',
    thunderstorm: 'Thunderstorm',
    snow: 'Snow',
    mist: 'Mist or fog',
    unknown: 'Unknown conditions',
  };
  return labels[condition];
}