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
