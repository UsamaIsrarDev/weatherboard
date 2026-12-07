# Known issues and roadmap

Verified on 2026-12-07 with the type-check (`tsc -b`), `vite build`, `npm run lint`, the unit and e2e tests, and `npm audit --omit=dev`.

## Verified status

| Check | Result |
| --- | --- |
| `npm run build` | passes (`tsc -b` including `api/`, then `vite build`; 16 precache entries, about 387 KiB) |
| Build output | `dist/manifest.webmanifest` lists 3 icons; `dist/sw.js` contains the `weather-api` route (same-origin `/api/weather` and Open-Meteo), the `/api/` navigation denylist and `importScripts` for `sw-reminder.js`; `dist/sw-reminder.js` exists |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm audit` (all) | 14 findings (13 moderate, 1 critical), all in dev tooling (`eslint`, `typescript-eslint` and `vite-plugin-pwa` build chains), not in the deployed bundle. The critical one is `cross-spawn` (Windows-only command injection) and is reachable only when running the dev tools on Windows |
| `npm run lint` | passes, 0 problems |
| `npm test` | 139 unit tests pass (33 of them for the proxy in `api/_proxy.test.ts`) |
| `npm run test:e2e` | 14 Playwright smoke tests pass |
| Production build with the CSP from `vercel.json` | headless Chromium: search and weather through `/api` and the Open-Meteo fallback work, 0 CSP violations, the service worker activates, a direct call to `api.openweathermap.org` is blocked |
| Key exposure | a production build was searched for the key values: not found |
| Proxy against the real OpenWeatherMap and GeoDB | **not yet verified**: tests mock the upstream APIs. Run the checklist in [DEPLOYMENT.md](./DEPLOYMENT.md) on the deployed URL |

## Open issues

1. The service worker reminder has no 15-minute fire window (see [REMINDERS.md](./REMINDERS.md)); the in-page scheduler does.
2. The weather-code text mapping exists twice (`hooks/useReminder.ts` and `public/sw-reminder.js`) because a service worker file in `public/` cannot import from the bundle. `hooks/reminderCodeText.test.ts` fails if the two copies disagree.
3. After removing a favourite, focus is not restored (the opener button leaves the DOM).
4. `.env` contains live keys on the author's machine. They are git-ignored, but if a key was ever shared (chat, upload, issue), rotate it at the provider and update `OWM_API_KEY` / `RAPIDAPI_KEY` in the host's environment variables.
5. The proxy has no per-client rate limit, so a visitor can still use up the free OpenWeatherMap or GeoDB quota by calling `/api/...` repeatedly (see [SECURITY.md](../SECURITY.md)).
6. If the functions are not deployed (404) weather does not fall back to Open-Meteo, because that case is an `unknown` error, not a recoverable one.
7. Not tested on Safari / iOS. Automated tests cover pure logic and the main user flows only (see [TESTING.md](./TESTING.md)); service worker, install and notifications are manual.

## Fixed

- All 6 lint problems (`set-state-in-effect` in `useWeather`, `useCitySearch` and `CitySearch`, `exhaustive-deps`, `only-export-components`, `no-useless-assignment`). `conditionLabel` now lives in `components/weatherLabels.ts`.
- Page heading now reads "WeatherBoard".
- The GeoDB comment in `api/searchCities.ts` now says 1 request per second and 1,000 per day.
- Unused Vite template files (`src/assets/*`, `public/icons.svg`) were removed.
- API keys are no longer readable in the browser: city search and OpenWeatherMap weather go through the serverless proxy in `api/` (see [API.md](./API.md)).
- Security headers are set through `vercel.json` (see [DEPLOYMENT.md](./DEPLOYMENT.md)).

## Limitations by design

- Not purely static: city search and OpenWeatherMap weather need the `/api` serverless functions. Weather falls back to Open-Meteo without them (when they fail with a server error or timeout), city search does not.
- Reminders when the app is closed are best effort (Periodic Background Sync, Chromium only, installed app, browser-chosen timing).
- Offline needs one earlier online visit plus a reload; only about the last two cities are cached.
- GeoDB free plan limits can produce a rate-limit message under heavy use.

## Roadmap

1. Add lint, unit tests and e2e tests to CI.
2. Extend the tests to the hooks and the service worker logic.
3. Per-client rate limiting for `/api/...`, then real Web Push with VAPID for guaranteed reminders.
4. Optional: unit toggle (data is already stored in metric), manual dark-mode switch (the CSS already follows `prefers-color-scheme`), animated icons.