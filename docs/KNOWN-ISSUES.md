# Known issues and roadmap

Verified on 2026-11-28 with Node, `npm ci`, `npm run build`, `npm run lint`.

## Verified status

| Check | Result |
| --- | --- |
| `npm run build` | passes (43 modules, 17 precache entries, about 392 KiB) |
| Build output | `dist/manifest.webmanifest` lists 3 icons; `dist/sw.js` contains the `weather-api` route and `importScripts` for `sw-reminder.js`; `dist/sw-reminder.js` exists |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm audit` (all) | 12 moderate, all in dev tooling (eslint / typescript-eslint chain), not in the deployed bundle |
| `npm run lint` | **5 errors, 1 warning** (below) |
| `npm test` | 105 unit tests pass (also under 4 different timezones) |
| `npm run test:e2e` | 14 Playwright smoke tests pass |

## Lint findings

| File | Rule | Suggested fix |
| --- | --- | --- |
| `hooks/useWeather.ts:89` | `react-hooks/set-state-in-effect` | derive the idle state when `city` is null instead of calling `setState` in the effect, or reset state when the city changes via a keyed reducer |
| `hooks/useCitySearch.ts:102` | `react-hooks/set-state-in-effect` | derive `results/status` for queries shorter than 2 characters during render |
| `components/CitySearch.tsx:57` | `react-hooks/set-state-in-effect` | same idea; avoid syncing state from props in an effect |
| `components/CitySearch.tsx:71` | `react-hooks/exhaustive-deps` (warning) | add the missing dependency or restructure |
| `components/weatherIcons.tsx:184` | `react-refresh/only-export-components` | move the non-component export to a separate file |
| `api/getWeather.ts:204` | `no-useless-assignment` | `let isDay = true;` is overwritten in both branches; declare without the initial value |

The README currently says "a few React Hooks findings"; the exact count is 6 problems.

## Other issues

1. `api/searchCities.ts` header comment still says the free tier is "10 req/s". The real limit is **1 request per second and 1,000 per day**. Fix the comment.
2. Service worker reminder has no 15-minute fire window (see [REMINDERS.md](./REMINDERS.md)).
3. Weather-code text mapping is duplicated in `useReminder.ts` and `public/sw-reminder.js`.
4. After removing a favourite, focus is not restored (the opener button leaves the DOM).
5. Page heading reads "Weather Board"; the product name is "WeatherBoard".
6. `.env` contains live keys on the author's machine. They are git-ignored, but if the file was ever shared or uploaded, rotate both keys.
7. README placeholders to fill before submission: the live Vercel URL, and the model used for prompts 4-6 in `PROMPTS.md`.
8. Vite template leftovers: `src/assets/react.svg`, `vite.svg`, `hero.png`, `public/icons.svg` are not referenced anywhere in `src/`, `index.html` or `vite.config.ts` (safe to delete).
9. Not tested on Safari / iOS. Automated tests cover pure logic and the main user flows only (see [TESTING.md](./TESTING.md)); service worker, install and notifications are manual.

## Limitations by design

- API keys are visible in the browser (client-only app).
- Reminders when the app is closed are best effort (Periodic Background Sync, Chromium only, installed app, browser-chosen timing).
- Offline needs one earlier online visit plus a reload; only about the last two cities are cached.
- GeoDB free plan limits can produce a rate-limit message under heavy use.

## Roadmap

1. Fix the 6 lint problems and add lint to CI.
2. Add the unit and e2e tests to CI, and extend them to the hooks and the service worker logic.
3. Small proxy (serverless function) to hold API keys; then real Web Push with VAPID for guaranteed reminders.
4. Security headers via `vercel.json` (see [DEPLOYMENT.md](./DEPLOYMENT.md)).
5. Optional: unit toggle (data is already stored in metric), manual dark-mode switch (the CSS already follows `prefers-color-scheme`), animated icons.
