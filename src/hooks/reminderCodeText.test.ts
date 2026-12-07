import { describe, expect, it } from 'vitest';
import swSource from '../../public/sw-reminder.js?raw';
import { getWeatherDesc } from './useReminder';

// public/sw-reminder.js is plain JS that cannot import from the app bundle, so
// it keeps its own copy of getWeatherDesc. This test pulls that copy out of the
// file and checks it gives the same text as the app's version for every code.
function loadServiceWorkerVersion(): (code: number) => string {
  const match = swSource.match(/function getWeatherDesc\(code\) \{[\s\S]*?\n\}/);
  if (!match) throw new Error('getWeatherDesc not found in public/sw-reminder.js');
  return new Function(`${match[0]}; return getWeatherDesc;`)() as (code: number) => string;
}

describe('weather code text stays in sync between app and service worker', () => {
  const swVersion = loadServiceWorkerVersion();

  it('matches for every WMO weather code range', () => {
    for (let code = -1; code <= 110; code++) {
      expect(swVersion(code), `code ${code}`).toBe(getWeatherDesc(code));
    }
  });
});