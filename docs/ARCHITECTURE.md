# Architecture

WeatherBoard is a single-page app: React 19 + TypeScript + Vite, plain CSS with design tokens, and `vite-plugin-pwa` (Workbox `generateSW`), plus two small Vercel serverless functions that act as an API proxy and hold the API keys. There is no database, no accounts and no runtime dependency besides React.

Paths in these docs are relative to `src/`, except `api/` and `vite-api-dev.ts` at the repository root. `src/api/` is the browser-side network layer; the root `api/` folder is the serverless proxy.

## Folder layout

```
src/
  api/          searchCities, getWeather (OpenWeatherMap), openMeteo (fallback), forecastUtils
  components/   CitySearch, WeatherPanel, FavouritesPanel, ReminderPanel, OfflineBanner, weatherIcons
  hooks/        useCitySearch, useWeather, useFavourites, useLastCity, useOnlineStatus, useReminder
  lib/          safeFetch, safeStorage, reminderSettings
  types/        errors.ts (AppError), weather.ts (shared weather types)
public/
  sw-reminder.js   service worker code for reminders (loaded via Workbox importScripts)
  pwa-*.png, apple-touch-icon.png, favicon.svg
api/               (repo root) serverless proxy: weather.ts, cities.ts, _shared.ts, _proxy.test.ts
vite-api-dev.ts    (repo root) Vite plugin that runs api/ in `npm run dev` and `npm run preview`
```

Layering rule: **components render, hooks hold state and side effects, `src/api/` talks to the network, `lib/` is framework-free helpers, `types/` is shared types.** Components never call `fetch` directly.

## Data flow

```
CitySearch --(onSelect)--> App (selectedCity)
                              |-- useLastCity  -> localStorage  (restore on launch)
                              |-- useMemo -> cityCoords (stable identity)
                              |-- useWeather(cityCoords) -> src/api/getWeather -> safeFetch -> /api/weather (proxy) -> OWM
                              |                                                \-> openMeteo (fallback, direct)
                              |-- useFavourites -> localStorage (+ storage event across tabs)
                              |-- useOnlineStatus -> OfflineBanner, auto-retry
                              \-- ReminderPanel -> useReminder -> localStorage + Cache API -> sw-reminder.js
```

`App.tsx` owns `selectedCity` and passes it down. Selecting a city from search or from the favourites panel goes through the same `handleSelect`.

## Key design decisions

1. **One fetch wrapper, typed errors.** Every browser request goes through `lib/safeFetch.ts`, which returns `{ data }` or `{ error: AppError }`. It never throws. See [ERROR-HANDLING.md](./ERROR-HANDLING.md).
2. **Cancellation everywhere.** `useCitySearch` and `useWeather` keep an `AbortController`; a newer request aborts the older one, and `aborted` errors are swallowed silently.
3. **Stable object identity.** `cityCoords` in `App.tsx` is wrapped in `useMemo`. Without it, `useWeather`'s effect re-ran on every render, causing an endless fetch/abort loop. Hooks also return `useMemo`/`useCallback`-stable values.
4. **Normalised weather model.** OWM and Open-Meteo are mapped to one `WeatherCondition` enum and one shape. Temperatures are stored in Celsius and wind in m/s; conversion belongs to the display layer, so a unit toggle needs no refetch.
5. **City-local time.** Daily grouping (`api/forecastUtils.ts`) shifts timestamps by the city's UTC offset and reads them as UTC, never using the browser's timezone. Open-Meteo times (city-local, no offset) are converted with `cityLocalToUnix`.
6. **Storage never crashes the app.** All `localStorage` access goes through `lib/safeStorage.ts`; stored data is validated on load (`parseAndValidate` in `useFavourites`, `useLastCity`, `reminderSettings`).
7. **Service worker cannot read `localStorage`.** Reminder settings are mirrored into the Cache API (`weatherboard-settings`) so both page and worker can read them.
8. **No remote images.** Weather icons are inline SVG so they work offline.
9. **Keys stay on the server.** The browser calls `/api/weather` and `/api/cities`; the functions in the root `api/` folder add `OWM_API_KEY` / `RAPIDAPI_KEY`, validate input, and map upstream failures to HTTP statuses that `safeFetch` already understands, so error handling and the Open-Meteo fallback did not need to change. The proxy returns the upstream JSON unchanged, so the mappers still work on the raw API shapes. See [API.md](./API.md).

## localStorage keys

| Key | Owner | Content |
| --- | --- | --- |
| `weatherboard:favourites` | `useFavourites` | array of up to 5 `{ id, name, country, countryCode, lat, lon }` |
| `weatherboard:lastCity` | `useLastCity` | last selected city |
| `weatherboard:reminder` | `reminderSettings` | `{ enabled, time, city, lastShownDate }` |

Cache API: cache `weatherboard-settings`, key `/__reminder-settings` (mirror of the reminder settings). Workbox caches: `workbox-precache-*` and `weather-api`.

## Styling

`src/index.css` defines tokens (`--clr-*`, `--sp-*`, `--radius-*`, `--text-*`, `--shadow-*`, `--duration-*`) and a `prefers-color-scheme: dark` override of the colour tokens. Component CSS sits next to its component. Mobile-first; layouts target 375 px, 768 px and 1280 px.