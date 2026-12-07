# Security

WeatherBoard is a static single-page app plus two small serverless functions (`api/weather.ts` and `api/cities.ts`) that act as a proxy and hold the API keys. There are no accounts and nothing is stored on a server. The browser sends city coordinates and search text to the app's own `/api` functions, which forward them to OpenWeatherMap and GeoDB Cities. The Open-Meteo fallback is called directly from the browser. Vercel keeps its normal request logs for the deployment.

## Reporting a vulnerability

Open a private security advisory on the GitHub repository (Security tab -> Report a vulnerability) or contact the maintainer through the GitHub profile. Please do not open a public issue for a vulnerability.

## What is stored and where

| Data | Location | Sensitivity |
| --- | --- | --- |
| Favourites (up to 5 cities), last city | `localStorage` | low (city names and coordinates) |
| Reminder settings (enabled, time, city, last shown date) | `localStorage` + Cache API `weatherboard-settings` | low |
| Weather responses (last ~2 cities) | Cache API `weather-api` | low |
| Notification permission | browser | controlled by the browser |
| `OWM_API_KEY`, `RAPIDAPI_KEY` | Vercel environment variables, local `.env` | **secret**, server side only |

No personal identifiers, credentials or payment data are collected. There are no cookies and no analytics.

## Threat model

| Threat | Status | Mitigation |
| --- | --- | --- |
| **API keys readable in the bundle** | Mitigated | The keys are server-only environment variables used by `api/*.ts`. The browser calls `/api/cities` and `/api/weather` and never sees a key. There is no `VITE_` variable left, a production build was checked for the key values (none found), and the CSP blocks direct calls to the key-based hosts. |
| **Proxy used as an open relay or to drain the quota** | Partly mitigated | The upstream host and path are fixed on the server, `sort` and `types` cannot be overridden, and input is validated (`type` allow-list, coordinate ranges, `namePrefix` 2 to 60 characters, `limit` 1 to 10). Edge caching (5 minutes weather, 1 hour cities) cuts upstream calls. **Not covered:** there is no per-client rate limit, so someone could still call the endpoints repeatedly and use up the free quota. If that happens, add rate limiting at the platform and rotate the keys. |
| **Leaking a key through errors or logs** | Mitigated | Upstream error bodies are never forwarded to the browser, error responses are `no-store`, and the functions log only a status code or error name, never a URL. Unit tests cover this. |
| **Tampered `localStorage`** (user, extension, old version) | Mitigated | All stored data is parsed in try/catch and validated for type, finiteness and length (max 5 favourites, `HH:MM` regex, date regex). Invalid data is discarded. |
| **XSS via API data** (city names etc.) | Mitigated | React escapes text. A search of `src/` finds no `dangerouslySetInnerHTML`, `innerHTML` or `eval`. |
| **Remote content / tracking** | Mitigated | No remote images or fonts; icons are inline SVG. |
| **Storage blocked or full** | Mitigated | `safeStorage` never throws; the UI says when favourites are not persistent. |
| **Request abuse / rate limits** | Mitigated in the browser | Debounce, cache, 2-char minimum, cancellation, 8 s timeout, typed rate-limit messages. |
| **Notification spam** | Mitigated | Permission asked only after an explanation and a click; at most one per day (date-based tag + `lastShownDate`); user can turn it off. |
| **Service worker serving stale or wrong content** | Mitigated | Precache with cleanup of outdated caches, `autoUpdate`, weather uses `NetworkFirst`, only status 200 cached, only `/api/weather` and Open-Meteo cached; `/api/cities` is never cached; `/api/...` navigations skip the app-shell fallback. |
| **Clickjacking, MIME sniffing, injected scripts** | Mitigated by `vercel.json` | A strict CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` and `no-cache` for `/sw.js` (see below). Confirm them on the deployed URL with the checklist in [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md). |
| **Dependency vulnerabilities** | Low | `npm audit --omit=dev` reports 0. `npm audit` reports 14 findings (13 moderate, 1 critical) in dev tooling only (ESLint and `vite-plugin-pwa` build chains, e.g. `cross-spawn` on Windows); not shipped. |

## Secrets handling

- `.env` and `.env.local` are listed in `.gitignore`; commit only `.env.example` (empty values).
- Verify before pushing: `git ls-files | grep -E '^\.env'` must print only `.env.example`.
- The keys are `OWM_API_KEY` and `RAPIDAPI_KEY`. They live in Vercel's environment variables and in the local `.env`, and are read only by the functions in `api/`.
- If a key was ever committed, pasted in a chat/issue or shared in a file, **rotate it** at the provider (OpenWeatherMap, RapidAPI) and update the host's environment variables (see [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)).
- Variables prefixed `VITE_` are public by design. Never put a real secret behind that prefix. The app currently has no `VITE_` variables.

## Security headers

`vercel.json` sets a strict CSP (tested against the production build), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `no-cache` for `/sw.js`.
The CSP allows `connect-src` only to the app itself and `api.open-meteo.com`, because OpenWeatherMap and GeoDB are called by the proxy, not by the browser. It needs `style-src-attr 'unsafe-inline'` for one inline `style` attribute in `weatherIcons.tsx`.

## Security review checklist

- [ ] `.env` untracked, keys rotated if exposed
- [ ] Keys are only read in `api/*.ts`, never behind a `VITE_` prefix; searching `dist/` for the key values finds nothing
- [ ] New proxy parameters are validated and the upstream URL stays fixed on the server
- [ ] CSP and headers deployed; check with browser DevTools console for violations
- [ ] `npm audit --omit=dev` clean
- [ ] No new `dangerouslySetInnerHTML` / `innerHTML` / `eval`
- [ ] New storage reads are validated
- [ ] New hosts called by the browser are added to the CSP deliberately