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
