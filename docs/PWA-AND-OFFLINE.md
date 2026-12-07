# PWA and offline mode

Configured in `vite.config.ts` with `vite-plugin-pwa` (`generateSW`, `registerType: 'autoUpdate'`). The service worker is **only generated in the production build**, so test with `npm run build && npm run preview` (http://localhost:4173).

## Manifest

`name` / `short_name` WeatherBoard, `id`, `start_url` and `scope` `/`, `display: standalone`, `theme_color #3b82f6`, `background_color #f5f7fa`.

Icons (in `public/`): `pwa-192x192.png` (any), `pwa-512x512.png` (any), `pwa-maskable-512x512.png` (maskable). Each icon has its own entry; `"any maskable"` on one entry is deliberately not used.

## Service worker

| Part | What it does |
| --- | --- |
| Precache | `**/*.{js,css,html,svg,png,ico}` -> app shell loads offline. `cleanupOutdatedCaches: true`, `navigateFallback: /index.html`, with `/api/...` excluded (`navigateFallbackDenylist`) so opening an API URL in the address bar reaches the function |
| Runtime cache `weather-api` | `NetworkFirst`, `networkTimeoutSeconds: 5`, max 4 entries, 7 days, status 200 only. Matches same-origin `/api/weather` (OpenWeatherMap through the proxy) and Open-Meteo `forecast` |
| `importScripts: ['sw-reminder.js']` | adds the reminder logic (see [REMINDERS.md](./REMINDERS.md)) |

**Why `NetworkFirst`:** weather must be fresh when online; the cache is only a fallback. `CacheFirst` would show yesterday's weather forever. About 4 entries means roughly the last two cities (two requests per city).

**Not cached:** city search, `/api/cities` (search queries are unique and useless offline). Offline search shows the "You are offline" error.

## Offline UX

- `useOnlineStatus` (`useSyncExternalStore` on `online` / `offline` events).
- `useLastCity` restores the last city on launch so offline launches show cached weather.
- `OfflineBanner` (`role="status"`, `aria-live="polite"`) says one of three things:
  - weather is on screen: "You're offline. Showing the last saved weather for {city}." plus when it was observed, **in the city's local time**
  - city chosen but no weather available: "Weather for {city} will load once you're back online."
  - no city: "You're offline. Searching for new cities needs a connection."
- Back online with a weather error on screen -> one automatic `retry()`.

## Installing the app

One manifest serves phones, tablets and desktops; there is no separate build per device. The app has no custom "Install" button, so installation uses each browser's own entry point.

| Device / browser | How to install |
| --- | --- |
| Android (Chrome, Edge) | Menu -> "Install app" / "Add to Home screen" (the browser may also show a prompt) |
| iPhone / iPad (Safari) | Share -> "Add to Home Screen" (uses `apple-touch-icon.png`); iOS shows no automatic prompt |
| Windows / macOS / Linux (Chrome, Edge) | Install icon at the right end of the address bar, or menu -> "Install WeatherBoard" |
| macOS Safari (Sonoma or newer) | File -> "Add to Dock" |
| Firefox desktop | Installing PWAs is not supported; the site works as a normal website |

Requirements: HTTPS (or `localhost`), the manifest with 192 px and 512 px icons, and a registered service worker. After installing, the app opens in its own window (`display: standalone`) and Periodic Background Sync for reminders becomes available in Chromium browsers.

Only the manifest and build output were verified here; installation was not tested on real iOS or Android tablet hardware.

## Limitation: first visit

The weather request of the very first visit happens before the service worker controls the page, so it is not cached. Offline mode therefore needs one prior online visit **plus one reload** with the service worker active.

## Verifying in DevTools (Application tab)

1. Manifest: name, theme colour, three icons.
2. Cache storage: `workbox-precache-*` and, after a reload, `weather-api`.
3. Select a city, reload, tick Offline, reload: weather and banner appear.
4. Delete `weather-api`, stay Offline, reload: banner says weather will load once back online.