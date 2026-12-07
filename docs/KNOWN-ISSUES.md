# Known issues and roadmap

Verified on 2026-12-07 with Node, `npm ci`, `npm run build`, `npm run lint`.

## Verified status

| Check | Result |
| --- | --- |
| `npm run build` | passes (44 modules, 16 precache entries, about 387 KiB) |
| Build output | `dist/manifest.webmanifest` lists 3 icons; `dist/sw.js` contains the `weather-api` route and `importScripts` for `sw-reminder.js`; `dist/sw-reminder.js` exists |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm audit` (all) | 14 findings (13 moderate, 1 critical), all in dev tooling (`eslint`, `typescript-eslint` and `vite-plugin-pwa` build chains), not in the deployed bundle. The critical one is `cross-spawn` (Windows-only command injection) and is reachable only when running the dev tools on Windows |
| `npm run lint` | passes, 0 problems |
| `npm test` | 106 unit tests pass |
| `npm run test:e2e` | 14 Playwright smoke tests pass |

## Open issues

1. The service worker reminder has no 15-minute fire window (see [REMINDERS.md](./REMINDERS.md)); the in-page scheduler does.
2. The weather-code text mapping exists twice (`hooks/useReminder.ts` and `public/sw-reminder.js`) because a service worker file in `public/` cannot import from the bundle. `hooks/reminderCodeText.test.ts` fails if the two copies disagree.
3. After removing a favourite, focus is not restored (the opener button leaves the DOM).
4. `.env` contains live keys on the author's machine. They are git-ignored, but if the file was ever shared or uploaded, rotate both keys at the provider and update the host's environment variables.
5. Not tested on Safari / iOS. Automated tests cover pure logic and the main user flows only (see [TESTING.md](./TESTING.md)); service worker, install and notifications are manual.

## Fixed

- All 6 lint problems (`set-state-in-effect` in `useWeather`, `useCitySearch` and `CitySearch`, `exhaustive-deps`, `only-export-components`, `no-useless-assignment`). `conditionLabel` now lives in `components/weatherLabels.ts`.
- Page heading now reads "WeatherBoard".
- The GeoDB comment in `api/searchCities.ts` now says 1 request per second and 1,000 per day.
- Unused Vite template files (`src/assets/*`, `public/icons.svg`) were removed.

## Limitations by design

- API keys are visible in the browser (client-only app).
- Reminders when the app is closed are best effort (Periodic Background Sync, Chromium only, installed app, browser-chosen timing).
- Offline needs one earlier online visit plus a reload; only about the last two cities are cached.
- GeoDB free plan limits can produce a rate-limit message under heavy use.

## Roadmap

1. Add lint, unit tests and e2e tests to CI.
2. Extend the tests to the hooks and the service worker logic.
3. Small proxy (serverless function) to hold API keys; then real Web Push with VAPID for guaranteed reminders.
4. Security headers via `vercel.json` (see [DEPLOYMENT.md](./DEPLOYMENT.md)).
5. Optional: unit toggle (data is already stored in metric), manual dark-mode switch (the CSS already follows `prefers-color-scheme`), animated icons.