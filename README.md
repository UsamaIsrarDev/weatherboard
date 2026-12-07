# WeatherBoard

A responsive, installable weather dashboard. Search any city, see current conditions and a 5-day forecast, save favourite cities, use it offline, and get a daily weather reminder.

- **Live app:** https://weatherboard-kappa.vercel.app/
- **Repository:** https://github.com/UsamaIsrarDev/weatherboard
- **Built for:** Edspire Frontend (React) technical challenge
- **AI-assisted build:** the full prompt history is in [PROMPTS.md](./PROMPTS.md)

## Features

| #   | Requirement                   | What it does                                                                                                                                                                                                                                                                                                                   |
| --- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 01  | City search with autocomplete | GeoDB Cities via RapidAPI, called through the app's own `/api/cities` proxy. 200 ms debounce (so results land inside the 300 ms budget), stale requests are cancelled with `AbortController`, results are cached per query, minimum 2 characters. Accessible combobox (ARIA roles, arrow keys, Enter, Escape). Visible loading, no-results and error states with a Retry button. |
| 02  | Weather display               | Current temperature, humidity, wind and icon, plus a 5-day forecast. Real data from OpenWeatherMap (through the `/api/weather` proxy), with automatic fallback to Open-Meteo. Loading skeleton and a specific error message for every failure.                                                                                                                    |
| 03  | Form validation               | Validated on blur, not only on submit. Messages say what failed and what to do (empty field, no results, offline, rate limited, bad key, server error, timeout).                                                                                                                                                               |
| 04  | Favourite cities              | Up to 5, stored in `localStorage`, quick-access panel, native `<dialog>` confirmation before removing. If storage is blocked, favourites still work in memory and the panel says they will not be saved.                                                                                                                       |
| 05  | PWA                           | Web manifest with 192 px, 512 px and maskable icons. Service worker precaches the app shell and caches the weather responses of the last viewed cities. The last city is restored on launch. An offline banner shows when the browser is offline.                                                                              |
| 06  | Push notifications            | Daily reminder at a time the user picks. The app explains why before the browser permission prompt. Works while the app is open everywhere, and in the background where the browser supports Periodic Background Sync (see limitations). Clear fallback messages for unsupported and denied states.                            |
| 07  | Responsive design             | Mobile-first layout designed for 375 px, 768 px and 1280 px, no horizontal scroll, touch targets of at least 44 px.                                                                                                                                                                                                            |
## Install as an app

WeatherBoard is a PWA, so it can be installed on phones, tablets and desktops. Use the production site (HTTPS), then:

- **Desktop (Chrome / Edge):** click the install icon at the right end of the address bar, or menu → "Install WeatherBoard".
- **Android (Chrome / Edge):** menu → "Install app" / "Add to Home screen".
- **iPhone / iPad (Safari):** Share → "Add to Home Screen".
- **Mac Safari:** File → "Add to Dock".

Once installed it opens in its own window and works offline. Details: [docs/PWA-AND-OFFLINE.md](./docs/PWA-AND-OFFLINE.md).

## Tech stack

React 19, TypeScript, Vite, `vite-plugin-pwa` (Workbox `generateSW`), plain CSS with design tokens. Two small Vercel serverless functions (`api/`) proxy the key-based APIs so the keys never reach the browser. No UI library and no runtime dependencies besides React.

## APIs used

| API                                                                              | Purpose                                                                                      | Key (server side) |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------- |
| [OpenWeatherMap](https://openweathermap.org/api)                                 | Current weather and 5-day / 3-hour forecast (free `/data/2.5` endpoints, not One Call)       | Yes               |
| [Open-Meteo](https://open-meteo.com)                                             | Fallback weather source, and the weather source used inside the service worker for reminders | No                |
| [GeoDB Cities](https://rapidapi.com/wirefreethought/api/geodb-cities) (RapidAPI) | City autocomplete                                                                            | Yes               |
| Notifications API, Service Worker, Periodic Background Sync                      | Daily reminder                                                                               | No                |

The browser never calls OpenWeatherMap or GeoDB directly. It calls `/api/weather` and `/api/cities` on the app's own domain; those functions add the key and forward the request. Open-Meteo has no key and is called directly. Details: [docs/API.md](./docs/API.md).

## Getting started

Requirements: a current Node.js LTS and npm.

```bash
git clone https://github.com/UsamaIsrarDev/weatherboard.git
cd weatherboard
npm install
cp .env.example .env      # on Windows cmd: copy .env.example .env
```

Fill in `.env`:

```
OWM_API_KEY=your OpenWeatherMap key (free signup, it can take a while to activate)
RAPIDAPI_KEY=your RapidAPI key (subscribe to the GeoDB Cities "Basic" plan, which is free)
```

These are server-side variables (no `VITE_` prefix on purpose): they are read only by the functions in `api/` and never reach the browser. `npm run dev` and `npm run preview` run those functions locally, so no extra tooling is needed.

Run it:

```bash
npm run dev        # development server
npm run build      # type-check and production build
npm run preview    # serve the production build (needed to test the service worker and offline mode)
```

The service worker is only active in the production build, so use `npm run build && npm run preview` to test installing, offline mode and reminders. When deploying, set the same two variables in your host's environment settings (Production and Preview) and redeploy after changing them. See [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md).

## Architecture

```
src/
  api/          searchCities, getWeather (OpenWeatherMap), openMeteo (fallback), forecastUtils
  components/   CitySearch, WeatherPanel, FavouritesPanel, ReminderPanel, OfflineBanner, weatherIcons
  hooks/        useCitySearch, useWeather, useFavourites, useLastCity, useOnlineStatus, useReminder
  lib/          safeFetch, safeStorage, reminderSettings
  types/        shared error and weather types
public/
  sw-reminder.js   service worker code for reminders, loaded with Workbox importScripts
api/               Vercel serverless proxy (repo root): weather.ts, cities.ts, _shared.ts, _proxy.test.ts
vite-api-dev.ts    runs those same functions inside the Vite dev and preview servers
```

Decisions worth knowing about:

- **API keys stay on the server.** `api/weather.ts` and `api/cities.ts` are the only code that sees `OWM_API_KEY` and `RAPIDAPI_KEY`. They use a fixed upstream host, validate every parameter, never forward upstream error bodies, and map upstream failures to the status codes the browser's `safeFetch` already understands (401/403, 429, 5xx), so error messages and the Open-Meteo fallback behave as before. The CSP only allows the app itself and Open-Meteo.
- **One fetch wrapper, typed errors.** Every request goes through `safeFetch`, which maps failures to a typed `AppError` (`network`, `offline`, `timeout`, `rate_limited`, `invalid_key`, `server`, `bad_response`, `no_results`, `aborted`). Each error carries a plain-language message and a retry hint, so the UI never shows a generic "Something went wrong". Requests have an 8 second timeout.
- **Debounce of 200 ms, not 300 ms.** The requirement is that results appear within 300 ms of the user pausing. The network time is added to the debounce, so a 300 ms debounce could never meet it.
- **Respecting the GeoDB free plan** (1 request per second, 1,000 per day): debounce, a per-query cache, a 2 character minimum, request cancellation and a 1 hour edge cache in the proxy.
- **OpenWeatherMap free endpoints only**, with Open-Meteo as fallback on rate limit, invalid key, server error, timeout or bad response (not when the user is offline or the request was cancelled). Both sources are normalised to the same internal shape and condition enum, and the UI shows a small note when the fallback was used.
- **City-local time.** The forecast is grouped into days using the city's UTC offset, not the browser's, so a user in Karachi sees Tokyo's days correctly. Temperatures are stored in Celsius and wind in m/s, so a unit toggle can be added without refetching.
- **Storage never crashes the app.** All `localStorage` access goes through `safeStorage` (access, read and write are wrapped in try/catch), and stored data is validated on load (favourites, last city, reminder settings).
- **Offline.** The Workbox runtime cache for weather (`/api/weather` and Open-Meteo) is `NetworkFirst` with a 5 second timeout and at most 4 entries (about the last two cities). City search (`/api/cities`) is deliberately not cached by the service worker.
- **Reminders without a backend.** A service worker cannot read `localStorage`, so the page mirrors the reminder settings into the Cache API where the worker can read them. The worker fetches Open-Meteo because it needs no API key (a file in `public/` cannot read `import.meta.env`). Notifications use a date-based `tag`, so a reminder shown by both the page and the worker replaces itself instead of stacking. Enabling reminders or changing the time schedules the first one for the next occurrence, and the in-page scheduler only fires within 15 minutes after the chosen time.

## Known limitations

- **Not purely client-only any more.** The app was first built client-only, with the keys in the browser bundle. I moved the two keys behind a small serverless proxy so they are no longer exposed. The cost is that city search and OpenWeatherMap weather now need the `/api` functions (Vercel or `npm run dev`). If those fail, weather still falls back to Open-Meteo, but city search does not. The proxy has no per-client rate limit, so a visitor could still use up the free quota (see [SECURITY.md](./SECURITY.md)). The client-only version is in the git history if it is ever required.
- **Reminders are best effort when the app is closed.** The browser has no API to fire a notification at an exact time without a push server. Without a backend I use Periodic Background Sync, which only works in Chromium-based browsers, only for an installed app, and where the browser (not the app) decides when it runs, so the notification may arrive late. Elsewhere reminders only appear while the app is open. The panel tells the user which case applies. Guaranteed delivery needs Web Push with VAPID keys and a server, which is out of scope here.
- **Reminder time is the user's local time**, and the reminder city is whichever city was chosen when the reminder was saved.
- **GeoDB free plan limits**: 1 request per second and 1,000 per day, so heavy use can hit a rate limit. The app shows a specific message when it does.
- **Offline needs one prior online visit** with the service worker active. Only about the last two cities are cached.
- **Not tested** in Safari or on iOS, and notifications there have extra requirements.
- **Tests:** 139 unit tests (Vitest, 33 of them for the proxy) and 14 end-to-end smoke tests (Playwright) cover the core logic and main flows. `npm run lint`, type-checking and the build all pass. The service worker, installation and notifications are verified manually (see [docs/TESTING.md](./docs/TESTING.md)).
- Optional extras (dark mode, °C/°F toggle, animated icons) are not implemented.
- `npm install` prints audit warnings for development dependencies (build and lint tooling). `npm audit --omit=dev` reports 0, so they are not part of the deployed bundle.

## How AI was used

The app was built mostly through an agentic IDE (Google Antigravity), prompt by prompt. [PROMPTS.md](./PROMPTS.md) lists every prompt in order, which model was used, and what the agent got wrong. Notable corrections:

- error handling that turned cancelled requests and server errors into misleading messages
- forecast times parsed in the wrong timezone in the fallback path
- an infinite refetch loop caused by an unstable object identity
- a phantom "no results" error after selecting a city
- reminders that fired immediately instead of on the next scheduled time

I also used a normal AI chat for planning, code review, generating the PWA icons, the security headers and the API-key proxy. Those fixes are marked in PROMPTS.md, which also has a short section on the work done after the six prompts.