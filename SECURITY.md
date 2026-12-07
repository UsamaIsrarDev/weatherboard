# Security

WeatherBoard is a client-only app: no server, no accounts, no user data leaves the browser except the city coordinates and search text sent to the three weather/geo APIs.

## Reporting a vulnerability

Open a private security advisory on the GitHub repository (Security tab -> Report a vulnerability) or contact the maintainer through the GitHub profile. Please do not open a public issue for a vulnerability.

## What is stored and where

| Data | Location | Sensitivity |
| --- | --- | --- |
| Favourites (up to 5 cities), last city | `localStorage` | low (city names and coordinates) |
| Reminder settings (enabled, time, city, last shown date) | `localStorage` + Cache API `weatherboard-settings` | low |
| Weather responses (last ~2 cities) | Cache API `weather-api` | low |
| Notification permission | browser | controlled by the browser |

No personal identifiers, credentials or payment data are collected. There are no cookies and no analytics.

## Threat model

| Threat | Status | Mitigation |
| --- | --- | --- |
| **API keys readable in the bundle** | Accepted risk | The app is client-only by requirement. Keys are restricted by plan limits (free tiers). Production fix: serverless proxy holding the keys. Rotate if abused. |
| **Tampered `localStorage`** (user, extension, old version) | Mitigated | All stored data is parsed in try/catch and validated for type, finiteness and length (max 5 favourites, `HH:MM` regex, date regex). Invalid data is discarded. |
| **XSS via API data** (city names etc.) | Mitigated | React escapes text. A search of `src/` finds no `dangerouslySetInnerHTML`, `innerHTML` or `eval`. |
| **Remote content / tracking** | Mitigated | No remote images or fonts; icons are inline SVG. |
| **Storage blocked or full** | Mitigated | `safeStorage` never throws; the UI says when favourites are not persistent. |
| **Request abuse / rate limits** | Mitigated | Debounce, cache, 2-char minimum, cancellation, 8 s timeout, typed rate-limit messages. |
| **Notification spam** | Mitigated | Permission asked only after an explanation and a click; at most one per day (date-based tag + `lastShownDate`); user can turn it off. |
| **Service worker serving stale or wrong content** | Mitigated | Precache with cleanup of outdated caches, `autoUpdate`, weather uses `NetworkFirst`, only status 200 cached, only two weather APIs cached; GeoDB is never cached. |
| **Clickjacking, MIME sniffing, injected scripts** | Open until headers are set | Use the headers in [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md). |
| **Dependency vulnerabilities** | Low | `npm audit --omit=dev` reports 0. `npm audit` reports 14 findings (13 moderate, 1 critical) in dev tooling only (ESLint and `vite-plugin-pwa` build chains, e.g. `cross-spawn` on Windows); not shipped. |

## Secrets handling

- `.env` is listed in `.gitignore`; commit only `.env.example` (empty values).
- Verify before pushing: `git ls-files | grep -E '^\.env'` must print only `.env.example`.
- If a key was ever committed, pasted in a chat/issue or shared in a file, **rotate it** at the provider (OpenWeatherMap, RapidAPI) and update the host's environment variables.
- Variables prefixed `VITE_` are public by design. Never put a real secret behind that prefix.

## Recommended headers

See `vercel.json` in [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md): a strict CSP (tested against the production build), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `no-cache` for `/sw.js`.
The CSP allows `connect-src` only to the three API hosts and needs `style-src-attr 'unsafe-inline'` for one inline `style` attribute in `weatherIcons.tsx`.

## Security review checklist

- [ ] `.env` untracked, keys rotated if exposed
- [ ] CSP and headers deployed; check with browser DevTools console for violations
- [ ] `npm audit --omit=dev` clean
- [ ] No new `dangerouslySetInnerHTML` / `innerHTML` / `eval`
- [ ] New storage reads are validated
- [ ] New external hosts added to the CSP deliberately