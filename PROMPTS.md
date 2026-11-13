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

===================================================================================================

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

===========================================================================================================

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

===========================================================================================================

Agent ne 3 extra files banayi (forecastUtils.ts, WeatherPanel.css, weatherIcons.tsx). Design theek tha, isliye maine rakh li.
Agent ne Open-Meteo ke city-local time ko browser timezone mein parse kiya, jis se doosre shehar ke forecast mein din aur ghante galat aate. Maine UTC parse aur offset subtraction se theek kiya (Tokyo ke slot par browser timezone badal kar verify kiya).
Agent ne Open-Meteo mein aaj ke guzre hue ghante bhi shamil kiye. Maine unhe filter kiya.

===========================================================================================================

Agent ne App.tsx mein har render par naya cityCoords object banaya, jis se useWeather ka effect infinite fetch/abort loop mein chala gaya (agent ke comment mein “stable reference” likha tha, jo galat tha). Maine useMemo se theek kiya.
Agent ne selection ke baad input ki value par dobara search chalne diya, jis se “No cities found” ka phantom error aaya. Maine search aur display ki state alag ki.

===========================================================================================================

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

Claude Sonnet 4.6 quota Antigravity pe khatam ho gaya, Prompt 4 ke liye ... model use kiya

===========================================================================================================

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
