# External APIs

| API | Purpose | Key | Used from |
| --- | --- | --- | --- |
| OpenWeatherMap `/data/2.5/weather` and `/data/2.5/forecast` | Current weather and 5-day / 3-hour forecast (free endpoints, not One Call) | `VITE_OWM_API_KEY` | `api/getWeather.ts` |
| Open-Meteo `/v1/forecast` | Fallback weather source, and the only source used by the service worker for reminders | none | `api/openMeteo.ts`, `hooks/useReminder.ts`, `public/sw-reminder.js` |
| GeoDB Cities via RapidAPI `/v1/geo/cities` | City autocomplete | `VITE_RAPIDAPI_KEY` | `api/searchCities.ts` |

Keys are read from `import.meta.env` at **build time** and are therefore embedded in the JavaScript bundle. See [SECURITY.md](../SECURITY.md).

## GeoDB Cities

- Request: `namePrefix`, `limit=5`, `sort=-population`, `types=CITY`. Headers `x-rapidapi-key` and `x-rapidapi-host`.
- Free plan: **1 request per second, 1,000 per day**. The app respects it with debounce, a per-query cache, a 2-character minimum and cancellation of stale requests.
- Not cached by the service worker.
- A 403 usually means the key is valid but the plan is not subscribed for that application.

## OpenWeatherMap

- Both endpoints are called in parallel with `units=metric`.
- New keys can take a while to activate; until then OWM answers 401, which triggers the fallback.

## Fallback to Open-Meteo

`getWeather` falls back when OWM fails with `rate_limited`, `invalid_key`, `server`, `timeout` or `bad_response`.
It does **not** fall back when the user is offline or the request was aborted. Any other error is surfaced as is.
The result carries `source: 'owm' | 'open-meteo'` and `WeatherPanel` shows a small note when the fallback was used.

Open-Meteo returns city-local times without an offset. `cityLocalToUnix` reads the string as UTC and subtracts the city's `utc_offset_seconds`. Hourly data is filtered from the current hour onwards so "Today" matches the OWM behaviour.

## Timeouts

`safeFetch` aborts any request after 8 seconds and reports a `timeout` error.

## Service worker caching of APIs

Only `api.openweathermap.org/data/2.5/(weather|forecast)` and `api.open-meteo.com/v1/forecast` are cached (`NetworkFirst`, 5 s network timeout, max 4 entries, 7 days, status 200 only).
