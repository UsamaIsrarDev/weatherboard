# PROMPTS.md

## IDE and tools

- **Agentic IDE (primary tool):** Google Antigravity (agent chat, Agent Manager view).
- **Models inside Antigravity:** Claude Sonnet 4.6 (Thinking) for prompts 1 to 3. The Claude quota ran out at the start of prompt 4, so I switched model: Gemini 3 Flash for prompts 4, 5 and 6.
- **Other AI assistance (disclosure):** I also used Claude in a normal chat window for planning, code review and debugging. It reviewed each build the agent produced, found the bugs listed below, wrote the replacement versions of the files marked "(fixed with Claude chat)", and generated the PWA icon files. Every one of those changes was applied and tested by me, and the reasoning is in my notes under each prompt.

Prompts are listed in the order I gave them, copied verbatim. Under each one I note what the agent got wrong and what I did about it.

---

## Prompt 1: Architecture and scaffold

**Prompt**

```text
I'm building "WeatherBoard", a client-only React + TypeScript + Vite PWA weather dashboard.
The Vite project is already created in this folder; vite-plugin-pwa is installed.

Do NOT build any features yet. Only set up the architecture:

1. Folder structure: src/api, src/components, src/hooks, src/lib, src/types.
2. A typed API layer in src/api with stubs (no real calls yet) for:
   - searchCities(query) using GeoDB Cities via RapidAPI
   - getWeather(lat, lon) using OpenWeatherMap (current + 5-day/3-hour forecast, free endpoints only, NOT One Call 3.0), with Open-Meteo as fallback
3. A shared error type so every failure has a user-friendly message and a retry hint
   (network failure, no results, rate limited, invalid key). No generic "Something went wrong".
4. A small CSS design system in src/index.css with CSS variables (colors, spacing, radius),
   mobile-first, with a calm, minimal dashboard look. No UI library.
5. Read keys from import.meta.env (VITE_OWM_API_KEY, VITE_RAPIDAPI_KEY).

Keep it minimal and readable. Explain your folder and typing decisions briefly at the end.
```

**What the agent got wrong / what I changed**

- The agent also wired the PWA plugin into `vite.config.ts` even though I had asked for architecture only, and it did not install `vite-plugin-pwa`, so the build broke. I installed the package and treated the config as something to redo properly later (prompt 5).
- `safeFetch` turned every thrown `AbortError` into a "network error" and every 5xx into the generic "An unexpected error occurred", which my own requirements forbid. Stale-request cancellation would have flashed false errors. I added separate `aborted`, `timeout`, `offline`, `server` and `bad_response` errors and a request timeout (fixed with Claude chat).
- A code comment claimed the GeoDB free tier allows 10 requests per second. The pricing page shows 1 request per second and 1,000 per day. I corrected it and designed the search around that limit (debounce, cache, abort).

## Prompt 2: City search with live autocomplete

**Prompt**

```text
Using the existing architecture in this project (src/api, src/types, the shared AppError type, and the CSS
variables in src/index.css), build the city search with live autocomplete (GeoDB Cities via RapidAPI).

Implement:

1. src/api/searchCities.ts: implement the real network call (remove the stub console.debug and the
   `void [...]` hacks). Change the signature to searchCities(query, { signal, limit }) and define the
   missing GeoDbResponse type ({ data: GeoDbCity[] }). Endpoint:
   https://wft-geo-db.p.rapidapi.com/v1/geo/cities with params namePrefix, limit=5, sort=-population,
   types=CITY. Use the existing safeFetch, passing the signal via options.signal. It already has a timeout
   and maps HTTP errors to AppError, and returns an error of kind 'aborted' for cancelled requests.
2. src/hooks/useCitySearch.ts: debounce of ~200ms (results must appear within 300ms of the user pausing,
   so do not use a 300ms debounce), AbortController to cancel stale requests, an in-memory cache per
   normalised query (the free plan is heavily rate limited), and a minimum of 2 characters before
   searching. Expose { results, status, error, retry }. The hook must silently ignore errors of kind
   'aborted' and never show them to the user.
3. src/components/CitySearch.tsx: an accessible combobox (role="combobox", aria-expanded,
   aria-controls, aria-activedescendant, listbox/option roles), keyboard support (ArrowUp/Down, Enter,
   Escape), and visible states for loading, no results, and API error with a Retry button.
4. Validation on blur, not only on submit: an empty field shows "Enter a city name to search".
   Show the specific AppError message and retryHint, never a generic "Something went wrong".
5. Touch targets at least 44px high. No horizontal scroll at 375px width.
6. Selecting a city calls onSelect({ name, country, countryCode, lat, lon }). Do NOT fetch weather yet.
   Render the component in App.tsx and show the selected city as plain text for now.
   Remove the Vite boilerplate from App.tsx and App.css.

Constraints:

- Do NOT modify src/lib/safeFetch.ts or src/types/errors.ts.
- Do NOT touch vite.config.ts or any PWA code.
- Do NOT create files beyond the ones listed above.
- Keep the code minimal and readable. At the end, list what you assumed.
```

**What the agent got wrong / what I changed**

- Worked on the first run. The error UI showed a specific message, hint and Retry button, which I verified by forcing a 403 with a missing GeoDB subscription.
- After selecting a city, the input value changed to "Karachi, Pakistan" and the hook searched for that text, producing a phantom "No cities found" error. I split the state into `inputValue` (what is displayed) and `searchQuery` (what is searched), so a selection no longer triggers a search (fixed with Claude chat).

## Prompt 3: Weather data layer and display

**Prompt**

```text
Build the weather data layer and display, using the existing src/api/getWeather.ts, src/api/openMeteo.ts,
src/types/weather.ts, the shared AppError type, safeFetch, and the CSS variables in src/index.css.
First read those files; reuse and fix them rather than rewriting from scratch.

Implement:

1. src/api/getWeather.ts: replace the stub with the real calls. getWeather(lat, lon, { signal }) calls
   OpenWeatherMap /data/2.5/weather and /data/2.5/forecast (free endpoints only, never One Call 3.0),
   units=metric, using safeFetch and passing the signal. Remove the console.debug stub and the
   `void [...]` hacks.
2. Fallback to Open-Meteo whenever OpenWeatherMap fails with kind rate_limited, invalid_key, server,
   timeout or bad_response (not 'aborted', and not when the user is offline). Currently it only falls
   back on the current-weather call; it must also cover the forecast call. Open-Meteo must return the
   exact same shape, and the result must say which source was used.
3. Timezones: OWM returns a timezone offset in seconds (city.timezone on the forecast, timezone on the
   current weather) and Open-Meteo supports timezone=auto. Include the city's UTC offset in the result
   and group the 3-hour OWM slots into daily summaries (min/max temp, dominant condition,
   precipitation) using the CITY's local time, not the browser's.
4. Normalise conditions into one internal enum (clear, clouds, rain, drizzle, thunderstorm, snow, mist,
   etc.) so both sources render identically. Keep temperatures in Celsius and wind in m/s internally;
   do conversions only in the display layer (a °C/°F toggle may be added later).
5. Icons: do NOT load remote images (they would break offline mode). Use inline SVG or emoji mapped from
   the condition enum, with a day/night variant for the current conditions.
6. src/hooks/useWeather.ts: useWeather(city) with AbortController for stale requests, status
   (idle/loading/success/error), data, error, and retry. Ignore 'aborted' errors.
7. src/components/WeatherPanel.tsx: current conditions (temperature, humidity, wind speed, icon,
   description), a 5-day forecast, a loading skeleton, and an error state showing the AppError message,
   retryHint, and a Retry button. Show a small note when data came from the Open-Meteo fallback.
8. Wire it up in App.tsx: when a city is selected from CitySearch, fetch and show its weather.
   Responsive at 375px, 768px and 1280px, no horizontal scroll, touch targets at least 44px.
9. Daily grouping edge case: the 40 OWM slots start from "now", so grouping by the city's local date
   can produce 6 groups, where the first and last are partial days. Show exactly 5 daily cards starting
   with today (label the first "Today"; its min/max only covers the remaining slots). Drop a partial
   6th day, and never show a day with fewer than 3 slots as a full day. For the dominant condition,
   prefer daytime slots (06:00-18:00 city-local) when available.

Constraints:

- Do NOT modify src/lib/safeFetch.ts, src/types/errors.ts, or vite.config.ts. No PWA code.
- Do NOT add persistence, favourites or notifications yet.
- Only create the new files listed above.
- Keep the code minimal and readable. At the end, list what you assumed.
```

**What the agent got wrong / what I changed**

- The agent created three files I had not listed (`forecastUtils.ts`, `WeatherPanel.css`, `weatherIcons.tsx`). The split was sensible, so I kept them.
- Open-Meteo returns city-local time strings without an offset. The agent parsed them with `new Date(str)`, which uses the browser's timezone, then added the city offset again. Forecast days and hours were wrong for any city outside the viewer's timezone. I parse them as UTC and subtract the city offset, The fix was checked by running the same input under three different browser timezones (fixed with Claude chat).
- Open-Meteo's hourly data started at midnight, so "Today" included hours that had already passed. I filter to the current hour onwards, matching the OpenWeatherMap behaviour.
- `App.tsx` created a new `cityCoords` object on every render (the comment claimed it was stable). `useWeather`'s effect depended on it, causing an endless fetch/abort loop and a permanent loading skeleton. I wrapped it in `useMemo` (fixed with Claude chat).

## Prompt 4: Favourites (max 5)

**Prompt**

```text
Add the Favourites feature (max 5 cities) using the existing architecture. First read src/App.tsx,
src/components/CitySearch.tsx, src/hooks/useWeather.ts and src/index.css, and follow their patterns.

Implement:

1. src/lib/safeStorage.ts: a tiny wrapper around localStorage. Merely ACCESSING window.localStorage can
   throw (blocked cookies, some private modes), and setItem can throw (quota). Wrap access, getItem and
   setItem in try/catch. Export { get(key): string | null, set(key, value): boolean, isAvailable(): boolean }.
   Never let a storage failure crash the app.
2. src/hooks/useFavourites.ts:
   - Favourite = { id, name, country, countryCode, lat, lon }, id = `${lat.toFixed(2)},${lon.toFixed(2)}`.
   - MAX_FAVOURITES = 5.
   - add(city) returns { ok: true } or { ok: false, reason: 'limit' | 'duplicate' }; remove(id);
     isFavourite(lat, lon); expose { favourites, add, remove, isFavourite, persistent } where persistent
     is false when storage is unavailable (favourites then still work in memory for the session).
   - Load once from storage with VALIDATION: JSON.parse inside try/catch, must be an array, each item
     needs string name/country and finite lat/lon, cap to 5. Corrupted data must be ignored, never crash.
   - Persist on every change. Sync across tabs via the 'storage' event.
   - Keep function identities stable (useCallback) and never create a new array/object unless the data
     actually changed. (An unstable object identity previously caused an infinite refetch loop.)
3. src/components/FavouritesPanel.tsx and FavouritesPanel.css: a quick-access panel.
   - Saved cities as buttons (click calls onSelect with the same SelectedCity shape CitySearch uses:
     { name, country, countryCode, lat, lon }). Show a "3/5" counter.
   - A remove button per city with aria-label "Remove Karachi from favourites". Removal MUST ask for
     confirmation using a native <dialog> opened with showModal() inside this same file:
     "Remove Karachi from favourites?" with Cancel and Remove buttons. Escape closes it, and focus
     returns to the button that opened it.
   - Empty state: "No favourites yet. Search for a city and tap the star to save it."
   - When persistent is false, show a visible note: "Saving is unavailable in this browser, so your
     favourites will be lost when you close this tab."
   - Touch targets at least 44x44px. At 375px width it must wrap with no horizontal scroll; on wide
     screens it can sit beside the weather.
4. App.tsx: add a star button next to the city heading. If the city is not saved, clicking it calls add().
   If the limit is reached, show the inline message "You can save up to 5 cities. Remove one to add
   another." (role="status"). If it is already saved, show a "Saved" state (aria-pressed="true"); removal
   happens only through the panel (with confirmation). Selecting a favourite from the panel sets the
   selected city so its weather loads. Keep the existing useMemo for cityCoords intact.

Constraints:

- Do NOT modify src/lib/safeFetch.ts, src/types/errors.ts, vite.config.ts, or anything in src/api.
- Do NOT add dependencies.
- Only create the files listed above; otherwise only edit App.tsx, App.css and the index.ts re-exports.
- No PWA, offline or notification code yet.
- Keep the code minimal and readable. At the end, list what you assumed.
```

**What the agent got wrong / what I changed**

- The agent followed the file and dependency constraints this time, including keeping the `useMemo` I had fixed.
- Claude chat reviewed the validation logic and tested it with corrupted storage values (invalid JSON, wrong types, more than 5 items, duplicates) and with a `localStorage` that throws on access or when the quota is full. None of them crashed the app. I then tested the feature in the browser: save, refresh, confirm-to-remove with Escape and Remove, the 5-city limit, and the 375 px layout.
- Known polish left: focus is not restored after removing a favourite, because the button that opened the confirm dialog is removed from the DOM.

## Prompt 5: Installable PWA and offline mode

**Prompt**

```text
Make WeatherBoard a real installable, offline-capable PWA. First read vite.config.ts, index.html,
src/App.tsx, src/hooks/useWeather.ts, src/hooks/useFavourites.ts and src/lib/safeStorage.ts, and follow
their patterns. The icons already exist in public/: pwa-192x192.png, pwa-512x512.png,
pwa-maskable-512x512.png, apple-touch-icon.png and favicon.svg. Do not create or modify them.

Implement:

1. vite.config.ts (keep vite-plugin-pwa with the generateSW strategy and registerType 'autoUpdate'):
   - Manifest: name "WeatherBoard", short_name "WeatherBoard", description, id "/", start_url "/",
     scope "/", display "standalone", theme_color "#3b82f6", background_color "#f5f7fa",
     and icons: pwa-192x192.png (192x192, purpose "any"), pwa-512x512.png (512x512, purpose "any"),
     pwa-maskable-512x512.png (512x512, purpose "maskable"). Never use purpose "any maskable" on one
     entry. Remove the old favicon.svg entry from the icons list.
   - includeAssets: favicon.svg, apple-touch-icon.png.
   - workbox: precache the app shell (js, css, html, svg, png, ico), cleanupOutdatedCaches: true,
     navigateFallback "/index.html".
   - workbox.runtimeCaching: ONE rule for the weather APIs, matching
     https://api.openweathermap.org/data/2.5/(weather|forecast) and https://api.open-meteo.com/v1/forecast,
     handler NetworkFirst, cacheName "weather-api", networkTimeoutSeconds 5, expiration
     { maxEntries: 4, maxAgeSeconds: 7 days }, cacheableResponse statuses [200].
     Do NOT cache GeoDB / rapidapi.com requests.
2. index.html: title "WeatherBoard", a meta description, meta theme-color "#3b82f6",
   <link rel="apple-touch-icon" href="/apple-touch-icon.png">. Keep lang="en" and the viewport tag.
3. src/hooks/useOnlineStatus.ts: useOnlineStatus() built on useSyncExternalStore, listening to the
   window 'online' and 'offline' events, snapshot navigator.onLine, server snapshot true.
4. src/hooks/useLastCity.ts: remember the last viewed city in localStorage via safeStorage
   (key "weatherboard:lastCity"). Validate on load like useFavourites does: try/catch around JSON.parse,
   name and country must be strings, lat and lon must be finite numbers, otherwise ignore it.
   Export { lastCity, saveLastCity }. Keep function identities stable with useCallback.
5. App.tsx:
   - Initialise selectedCity lazily from the saved last city, and save every newly selected city
     (from search or from the favourites panel). Keep the existing useMemo for cityCoords intact.
   - When the browser goes back online and the weather status is 'error', call retry() once.
     No effect loops, no stale closures, and satisfy react-hooks/exhaustive-deps.
   - Render the offline banner at the top of the page.
6. src/components/OfflineBanner.tsx and OfflineBanner.css: when offline, show a banner (role="status",
   aria-live="polite", visible but calm, matching the existing design tokens):
   "You're offline. Showing the last saved weather for {city}." If no city is selected: "You're offline.
   Searching for new cities needs a connection." When weather data is on screen, also show when that
   data was observed, in the CITY's local time (use utcOffsetSeconds, not the browser timezone).
   No horizontal scroll at 375px; the banner must not cover the search field.

Constraints:

- Do NOT modify anything in src/api, src/lib/safeFetch.ts or src/types/errors.ts.
- No notification or push code yet, and no new dependencies.
- Only create the files listed above; otherwise only edit vite.config.ts, index.html, App.tsx, App.css
  and the index.ts re-exports.
- After editing, run `npm run build` and confirm that dist/manifest.webmanifest lists all three icons
  and that dist/sw.js contains the weather-api runtime route.
- Keep the code minimal and readable. At the end, list what you assumed.
```

**What the agent got wrong / what I changed**

- The agent followed the constraints and the generated manifest and service worker matched the spec (three icons, `NetworkFirst` runtime cache for the weather APIs only, never GeoDB).
- The offline banner always said "Showing the last saved weather for {city}", even when nothing was cached and the panel showed an error. I changed it to claim saved weather only when weather is actually on screen (fixed with Claude chat).
- I tested offline mode in a production build. The weather request must go through the service worker at least once before it is cached, so the first visit needs one reload.

## Prompt 6: Daily weather reminder

**Prompt**

```text
Add a daily morning weather reminder (Requirement 06), client-side only. First read vite.config.ts,
src/App.tsx, src/hooks/useFavourites.ts, src/lib/safeStorage.ts, src/components/FavouritesPanel.tsx and
src/index.css, and follow their patterns.

Design decisions (follow these exactly):

- Keep vite-plugin-pwa with generateSW. Add the custom service worker logic as a plain JS file
  public/sw-reminder.js, loaded with workbox.importScripts: ['sw-reminder.js'] in vite.config.ts. That
  is the ONLY change allowed in vite.config.ts.
- A service worker cannot read localStorage. Share the reminder settings with it through the Cache API:
  the page writes a JSON Response under the key "/\_\_reminder-settings" in a cache named
  "weatherboard-settings" (never touched by workbox), and the service worker reads it from there.
- The reminder time is the USER's local time (HH:MM, from an <input type="time">).
- The service worker fetches weather from Open-Meteo (no API key; never OpenWeatherMap, because a
  public/ file cannot read import.meta.env). Use latitude/longitude, current + daily temperature
  max/min, timezone=auto.

Implement:

1. public/sw-reminder.js:
   - 'periodicsync' event, tag 'weatherboard-daily': read settings from the cache; if reminders are
     enabled, the current local time is at or after the reminder time, and today's date (user local,
     YYYY-MM-DD) is not the stored lastShownDate, then fetch Open-Meteo for the saved city and call
     self.registration.showNotification with title "Weather in {city}" and a body like
     "30°C, few clouds. High 32°, low 24°." Use tag `weatherboard-daily-${YYYY-MM-DD}` so duplicates
     replace each other. Save lastShownDate back into the cache. Wrap everything in try/catch: if the
     fetch fails, still show "Check today's weather in {city}". Never throw.
   - 'notificationclick': close the notification, focus an existing app window if there is one,
     otherwise clients.openWindow('/').
   - Use event.waitUntil correctly. No external imports.
2. src/lib/reminderSettings.ts:
   - Type ReminderSettings = { enabled: boolean; time: string /_ "HH:MM" _/; city: { name, country, lat,
     lon } | null; lastShownDate: string | null }.
   - parseAndValidate(raw: string | null): validated like useLastCity (try/catch around JSON.parse, time
     must match /^([01]\d|2[0-3]):[0-5]\d$/, lat/lon finite). Return defaults on any problem.
   - load()/save() through safeStorage under "weatherboard:reminder", and mirrorToServiceWorker(settings)
     that writes the same JSON into the Cache API as described above (guard with 'caches' in window,
     try/catch, never throw).
   - isDue(now: Date, settings): boolean using the user's local time and lastShownDate.
3. src/hooks/useReminder.ts: useReminder(currentCity):
   - Expose { support, permission, settings, enable, disable, saveSettings, sendTest, error } where
     support is { notifications, serviceWorker, periodicSync } booleans and permission is
     'default' | 'granted' | 'denied' | 'unsupported'.
   - enable(): calls Notification.requestPermission() ONLY when invoked by the caller (the UI shows the
     explanation first). On 'granted', set enabled, store settings, mirror to the service worker, and
     try registration.periodicSync.register('weatherboard-daily', { minInterval: 60 _ 60 _ 1000 }) when
     available (try/catch; Chrome decides the real interval). On 'denied' or an exception, set a clear
     error and leave the rest of the app untouched.
   - disable(): set enabled false, mirror, unregister periodic sync if available.
   - sendTest(): navigator.serviceWorker.ready then registration.showNotification with title
     "WeatherBoard test" and a body that names the chosen city. Must work with the tab open.
   - In-page scheduler while the app is open: a setInterval every 30 seconds that checks isDue() and,
     when due, fetches Open-Meteo for the saved city, shows the notification through the service
     worker registration, and updates lastShownDate (persist and mirror). Clear the interval on
     cleanup, keep callback identities stable with useCallback, and do not create new objects on every
     render. It must satisfy react-hooks/exhaustive-deps and must not cause render loops.
4. src/components/ReminderPanel.tsx and ReminderPanel.css, placed in a <details> section titled
   "Daily reminder" under the favourites panel:
   - If notifications or service workers are unsupported: show "Reminders are not supported in this
     browser." and nothing else.
   - If permission is 'denied': show "Notifications are blocked for this site. You can allow them in your
     browser's site settings; the rest of the app keeps working." No enable button.
   - If not enabled: show an explanation card BEFORE any browser prompt: "Get a weather summary every
     morning. WeatherBoard needs notification permission to show it. We only ask after you press
     Continue, and you can turn it off any time." with a Continue button that calls enable(), and a
     Not now button.
   - If enabled: a time input (validate on blur: empty or invalid shows "Pick a reminder time", inline,
     role="alert"), the reminder city (current selected city, with a "Use {current city}" button when it
     differs), a Save button, a "Send test notification" button, and a Turn off button.
   - Honest delivery note under the controls: if periodicSync is supported, "Reminders can arrive even
     when the app is closed (Chrome/Edge, installed app). The exact time is chosen by the browser and
     may be delayed." Otherwise "Reminders only appear while WeatherBoard is open in this browser."
   - Touch targets at least 44x44px, no horizontal scroll at 375px, visible focus styles, labels on all
     inputs, and use the existing design tokens.
5. App.tsx: render the ReminderPanel under the FavouritesPanel and pass the currently selected city. Keep
   the existing useMemo for cityCoords intact.

Constraints:

- Do NOT modify src/api, src/lib/safeFetch.ts or src/types/errors.ts. No new dependencies.
- Only create the files listed above; otherwise only edit vite.config.ts (importScripts only), App.tsx,
  App.css and the index.ts re-exports.
- After editing, run `npm run build` and confirm that dist/sw.js contains the importScripts call for
  sw-reminder.js and that dist/sw-reminder.js exists.
- Keep the code minimal and readable. At the end, list what you assumed.
```

**What the agent got wrong / what I changed**

- The agent followed the constraints and only added `importScripts` to `vite.config.ts`. The service worker logic was tested in a mocked environment (via Claude chat) for six scenarios (after the time, before the time, already shown today, disabled, failed fetch, no settings). I then tested the notifications myself in the browser: the permission explainer, the test notification, a scheduled notification two minutes ahead, and a blocked-permission state.
- Bug: enabling reminders in the afternoon (default time 08:00) fired a notification within 30 seconds, and opening the app at any time after the reminder time fired it too. A "morning reminder" must start from the next occurrence. I made enable and time changes schedule from the next occurrence and limited the in-page scheduler to a 15-minute window after the chosen time (fixed with Claude chat).
- Design decision, documented in the README: with no backend there is no guaranteed delivery while the app is closed. I used Periodic Background Sync (Chromium, installed app, browser-chosen timing) plus an in-page scheduler, and the UI says honestly which of the two applies.

---

## After the six prompts: security hardening (Claude chat)

These changes were not agent prompts. I did them step by step in a normal Claude chat after the six prompts above, as one branch and one pull request with several commits. Claude wrote the code and ran the checks in its own sandbox; I applied each step, committed it and tested it.

**What triggered it:** while preparing the security headers I asked whether it was a security problem that the `VITE_` environment variables end up readable in the browser. The answer was yes: anything with that prefix is copied into the JavaScript bundle. It laid out three options: rotate and restrict the keys, accept and document the risk, or move the keys behind a small serverless proxy. The proxy goes beyond the client-only brief of the challenge, but I chose it because it is the only option that actually keeps the keys out of the browser.

**Security headers (`vercel.json`).** A strict CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` and `no-cache` for `/sw.js`. Tested against the production build in a real Chromium: no CSP violations, the service worker activates, and a control test confirmed the CSP really blocks things.

**API-key proxy, in five steps:**

1. `api/weather.ts`, `api/cities.ts` and `api/_shared.ts`: Vercel functions that hold `OWM_API_KEY` and `RAPIDAPI_KEY`, validate input, use a fixed upstream URL, never forward upstream error bodies, and map upstream statuses to the ones `safeFetch` already understands.
2. `searchCities.ts` and `getWeather.ts` now call `/api/cities` and `/api/weather`; the `VITE_` variables are gone from the client. The mappers and the Open-Meteo fallback did not change. The `invalid_key` hint no longer tells users to edit a `.env` file.
3. `vite-api-dev.ts`, a small Vite plugin that runs the same `api/` files in `npm run dev` and `npm run preview`, so local development does not need the Vercel CLI.
4. Tests and config: the e2e mocks moved to the `/api` URLs, with a guard that fails a test if the browser ever calls OpenWeatherMap or GeoDB directly; the service worker cache rule now matches `/api/weather`; the CSP `connect-src` lost the two key-based hosts; `api/` is type-checked by `tsc -b`; 33 new unit tests cover the proxy.
5. Documentation updated to match (README, SECURITY.md, and the files in `docs/`).

**What the checks showed:** `tsc -b`, lint and the build pass, 139 unit tests and 14 e2e tests pass, `npm audit --omit=dev` reports 0, and a production build contains no key values. The proxy was tested against mocked upstream APIs only, because the sandbox had no internet; the live check against the real APIs is the deployment checklist in `docs/DEPLOYMENT.md`.