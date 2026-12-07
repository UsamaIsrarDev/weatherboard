# Testing

WeatherBoard has two automated layers plus a manual checklist for what only a real browser or device can verify (installing, offline with a service worker, notifications).

| Layer | Tool | Count | What it covers |
| --- | --- | --- | --- |
| Unit | Vitest (Node, no DOM) | 139 | pure logic: forecast grouping, time conversion, validators, reminder scheduling, `safeFetch`, `safeStorage`, and the serverless proxy (validation, key handling, status mapping) |
| End-to-end smoke | Playwright (Chromium) | 14 | search, weather, fallback, errors, favourites, last city, layout, offline banner, with the `/api` proxy and Open-Meteo mocked |
| Manual | checklist below | - | PWA install, service worker offline, notifications, real devices |

## Commands

```bash
npm test                 # unit tests (vitest run)
npm run test:watch       # unit tests in watch mode
npx playwright install chromium   # once, to download the browser
npm run test:e2e         # starts the dev server and runs the smoke tests
npm run build            # tsc -b also type-checks the test files and the api/ folder
```

Unit tests do not depend on the machine timezone. Check that yourself with, for example, `TZ=Pacific/Auckland npm test` and `TZ=America/Los_Angeles npm test`.

## Unit tests (`src/**/*.test.ts` and `api/**/*.test.ts`)

| File | What it protects |
| --- | --- |
| `api/forecastUtils.test.ts` | exactly 5 days, "Today" label, grouping by the **city's** date (Tokyo, New York), min/max/precip, days with fewer than 3 slots dropped, daytime-preferred dominant condition |
| `api/openMeteo.test.ts` | `cityLocalToUnix` (the wrong-timezone bug), WMO code mapping, full mapping of a mocked response (Today only covers remaining hours, `source: 'open-meteo'`) |
| `lib/safeFetch.test.ts` | every HTTP status to error kind, bad JSON, network vs offline, caller abort vs timeout, message and retry hint always present |
| `lib/safeStorage.test.ts` | storage that throws on access, throws on write (quota), or does not exist |
| `hooks/useFavourites.test.ts` | validator: bad JSON, wrong types, duplicates, cap of 5, trimming |
| `hooks/useLastCity.test.ts` | validator for the saved last city |
| `lib/reminderSettings.test.ts` | validator (time regex, city, date), defaults are never mutated, `isDue` |
| `hooks/useReminder.test.ts` | `scheduleFromNow` (the "fires immediately" bug), 15-minute fire window boundaries |
| `hooks/reminderCodeText.test.ts` | the weather-code text in `useReminder.ts` and in `public/sw-reminder.js` (a separate copy, since a service worker cannot import from the bundle) gives the same result for every code |
| `api/_proxy.test.ts` (repo root, not under `src/`) | the serverless proxy with a mocked `fetch`: the server key is added and units are fixed, input validation (bad type, coordinates out of range, short or long `namePrefix`, bad `limit`) answers 400 and never calls upstream, `sort` and `types` cannot be overridden, edge cache headers, missing key gives 500, upstream 401/403/429/5xx/timeout/unreachable map to the documented statuses, and neither the upstream error body nor the key leaks into a response or the logs |

Paths in the table above are relative to `src/` unless stated otherwise. The file name starts with `_` so Vercel does not deploy the test as a function.

To keep the tests independent of React, five small helpers were exported without any logic change: `cityLocalToUnix` (`api/openMeteo.ts`) and `getWeatherDesc`, `hasPassedToday`, `isWithinFireWindow`, `scheduleFromNow` (`hooks/useReminder.ts`).

## End-to-end smoke tests (`e2e/`)

`e2e/mocks.ts` intercepts the app's own `/api/cities` and `/api/weather` routes and Open-Meteo, so no API keys or network are needed and the tests are deterministic. A guard fails the test if the browser ever calls `api.openweathermap.org` or `wft-geo-db.p.rapidapi.com` directly. The dev server is used (no service worker; Playwright mocks do not see requests that a service worker makes).

Scenarios: 2-character minimum and 5 forecast cards; no phantom "No cities found" after selecting; validation on blur; fallback to Open-Meteo on a 429; specific error with Retry when both weather sources fail; rejected GeoDB key; save, reload, cancel / Escape / confirm removal; refusal of a 6th favourite; corrupted `localStorage`; last city restored; no horizontal scroll at 375, 768 and 1280 px; offline banner.

## Do the tests really catch bugs?

Checked by temporarily re-introducing old bugs: browser-timezone parsing of Open-Meteo times, grouping by UTC date, a reminder that fires immediately, 4 forecast days instead of 5, and a favourites limit of 6. Each made the matching tests fail, and everything passed again after restoring the code.

## Not covered by automated tests

The proxy against the real OpenWeatherMap and GeoDB APIs (tests mock them), service worker and offline mode with a real worker, installability, notifications and Periodic Background Sync, real devices and Safari / iOS, and the React hooks themselves (`useCitySearch`, `useWeather`) beyond what the e2e tests exercise. Use the manual checklist.

## Manual checklist (about 15 minutes)

Use `npm run build && npm run preview` for items marked (prod).

**Search**
- [ ] Type "k": nothing happens. Type "ka": loading, then up to 5 results.
- [ ] Arrow keys move, Enter selects, Escape closes.
- [ ] Gibberish query shows "No cities found..." with a hint.
- [ ] Clear the field and blur: "Enter a city name to search".
- [ ] Select a city: no phantom "No cities found" appears.

**Weather**
- [ ] Skeleton, then current conditions and exactly 5 cards, first labelled "Today".
- [ ] Block `/api/weather` in DevTools (Network > right-click the request > Block request URL), search again: Open-Meteo data shows with the fallback note.
- [ ] Pick a city far from your timezone (Tokyo): day labels and temps look sane.

**Favourites**
- [ ] Save, reload: still there. Save a 6th: limit message.
- [ ] Remove button opens the dialog; Escape cancels; Remove deletes.
- [ ] Put `weatherboard:favourites` = `abc`, `{"a":1}`, 7 valid items: app does not crash, at most 5 loaded.
- [ ] Block site data in the browser: favourites work, note says they will not be saved.

**PWA / offline (prod)**
- [ ] Application > Manifest shows 3 icons; install prompt is available.
- [ ] After one reload, `weather-api` cache exists.
- [ ] Offline + reload shows weather and the banner with city-local observed time.
- [ ] Delete `weather-api`, offline + reload: "will load once you're back online".
- [ ] Go back online while an error is shown: automatic retry.

**Reminder (prod)**
- [ ] Explanation card appears before the browser prompt.
- [ ] "Send test notification" shows a notification.
- [ ] Set the time 2 minutes ahead and keep the tab open: notification arrives.
- [ ] Set a time that already passed: nothing fires immediately.
- [ ] Block notifications in site settings: blocked message, rest of the app works.
- [ ] Console: read `caches.open('weatherboard-settings')` -> `/__reminder-settings` and see the 4 fields.

**Proxy (on the deployed URL)**
- [ ] `/api/weather?type=current&lat=24.86&lon=67.01` returns JSON, and `/api/cities?namePrefix=kar` returns JSON with a `data` array.
- [ ] `/api/weather?type=current&lat=999&lon=1` returns 400 `bad_request`.
- [ ] Network tab while searching: requests go to `/api/...` and Open-Meteo only, never to `api.openweathermap.org` or `wft-geo-db.p.rapidapi.com`.
- [ ] Sources tab, search all files (Ctrl+Shift+F) for the first 6 characters of each key: no match.

**Layout**
- [ ] 375, 768, 1280 px: no horizontal scroll; buttons at least 44 px.