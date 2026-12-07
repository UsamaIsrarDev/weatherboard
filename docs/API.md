# External APIs

The browser talks to two kinds of endpoints: the app's own **serverless proxy** (`/api/cities`, `/api/weather`) and **Open-Meteo** directly. OpenWeatherMap and GeoDB are only ever called by the proxy, so their keys stay on the server.

| API | Purpose | Key | Reached through |
| --- | --- | --- | --- |
| OpenWeatherMap `/data/2.5/weather` and `/data/2.5/forecast` | Current weather and 5-day / 3-hour forecast (free endpoints, not One Call) | `OWM_API_KEY` (server env var) | `/api/weather`, called from `src/api/getWeather.ts` |
| Open-Meteo `/v1/forecast` | Fallback weather source, and the only source used by the service worker for reminders | none | direct, from `src/api/openMeteo.ts`, `src/hooks/useReminder.ts`, `public/sw-reminder.js` |
| GeoDB Cities via RapidAPI `/v1/geo/cities` | City autocomplete | `RAPIDAPI_KEY` (server env var) | `/api/cities`, called from `src/api/searchCities.ts` |

The keys have no `VITE_` prefix, so they are never part of the JavaScript bundle. See [SECURITY.md](../SECURITY.md).

## The proxy (`api/`)

Three files at the repository root: `api/weather.ts`, `api/cities.ts` and the shared helper `api/_shared.ts` (a leading `_` stops Vercel from exposing a file as a route). Vercel deploys each route file as a serverless function. Locally, `vite-api-dev.ts` runs the same files inside `npm run dev` and `npm run preview`.

| Route | Query parameters | Upstream call |
| --- | --- | --- |
| `GET /api/weather` | `type=current` or `forecast`, `lat` (-90..90), `lon` (-180..180) | OpenWeatherMap `/data/2.5/weather` or `/forecast` with `units=metric` and the server key |
| `GET /api/cities` | `namePrefix` (2 to 60 characters), `limit` (whole number 1 to 10, default 5) | GeoDB `/v1/geo/cities` with `sort=-population`, `types=CITY` and the RapidAPI headers |

Rules the proxy follows:

- **Not an open proxy.** The upstream URL is built on the server from a fixed host and path. The browser can only set the parameters in the table; `sort` and `types` cannot be overridden. Invalid input gets a 400 and never reaches the upstream API.
- **Successful responses are passed through unchanged**, so the mappers in the app (`toCity`, `toCurrentWeather`, ...) work on the raw API shapes as before.
- **Upstream error bodies are never forwarded** (they can echo URLs or keys), and the server logs contain only a status code or error name, never a URL.
- **Edge caching** of 200 responses only: weather `s-maxage=300` (5 minutes), cities `s-maxage=3600` (1 hour). This also saves GeoDB's free quota. Errors are `no-store`.
- **6 second upstream timeout**, shorter than the 8 second timeout in the browser's `safeFetch`.

Status mapping, chosen so `safeFetch` and the Open-Meteo fallback keep working without changes:

| Upstream result | Proxy answers | Error kind in the app |
| --- | --- | --- |
| 401 or 403 (key rejected) | same status | `invalid_key` |
| 429 | 429 | `rate_limited` |
| any other non-2xx | 502 | `server` |
| upstream timeout | 504 | `server` |
| upstream unreachable | 502 | `server` |
| server key missing | 500 | `server` |
| bad input (cannot come from the UI) | 400 | `unknown` |

## GeoDB Cities

- Request built by the proxy: `namePrefix`, `limit`, `sort=-population`, `types=CITY`, headers `x-rapidapi-key` and `x-rapidapi-host`.
- Free plan: **1 request per second, 1,000 per day**. The app respects it with debounce, a per-query cache, a 2-character minimum, cancellation of stale requests, and the proxy's 1 hour edge cache.
- Not cached by the service worker.
- A 403 usually means the key is valid but the plan is not subscribed for that application.

## OpenWeatherMap

- Both endpoints are called in parallel (`/api/weather?type=current` and `type=forecast`), with `units=metric` added by the proxy.
- New keys can take a while to activate; until then OWM answers 401, which the proxy passes on and which triggers the fallback.

## Fallback to Open-Meteo

`getWeather` falls back when the OWM request (through the proxy) fails with `rate_limited`, `invalid_key`, `server`, `timeout` or `bad_response`. This includes a missing server key and a proxy 5xx or timeout, so weather keeps working when the upstream or the proxy has a temporary problem. A 404 (functions not deployed at all) is an `unknown` error and does not trigger the fallback.
It does **not** fall back when the user is offline or the request was aborted. Any other error is surfaced as is.
The result carries `source: 'owm' | 'open-meteo'` and `WeatherPanel` shows a small note when the fallback was used.

City search has no fallback: if `/api/cities` fails, the search shows the specific error with a Retry button.

Open-Meteo returns city-local times without an offset. `cityLocalToUnix` reads the string as UTC and subtracts the city's `utc_offset_seconds`. Hourly data is filtered from the current hour onwards so "Today" matches the OWM behaviour.

## Timeouts

`safeFetch` aborts any request after 8 seconds and reports a `timeout` error.

## Service worker caching of APIs

Only same-origin `/api/weather` and `api.open-meteo.com/v1/forecast` are cached (`NetworkFirst`, 5 s network timeout, max 4 entries, 7 days, status 200 only). `/api/cities` is not cached. Navigations to `/api/...` skip the app-shell fallback.