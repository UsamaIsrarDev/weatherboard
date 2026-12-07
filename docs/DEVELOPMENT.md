# Development guide

## Setup

```bash
git clone https://github.com/UsamaIsrarDev/weatherboard.git
cd weatherboard
npm install
cp .env.example .env     # Windows cmd: copy .env.example .env
```

Fill `.env`:

```
OWM_API_KEY=your OpenWeatherMap key
RAPIDAPI_KEY=your RapidAPI key (subscribe to GeoDB Cities "Basic")
```

These are server-side variables on purpose (no `VITE_` prefix). The functions in `api/` read them; `vite-api-dev.ts` loads `.env` for `npm run dev` and `npm run preview`. They never reach the browser. `.env` is git-ignored. Never commit it.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | dev server (no service worker); also serves `/api/*` by running the real `api/` functions |
| `npm run build` | `tsc -b` then `vite build` |
| `npm run preview` | serve `dist/` on :4173 (also serves `/api/*`); needed to test PWA, offline, reminders |
| `npm run lint` | ESLint (flat config, `typescript-eslint`, `react-hooks`, `react-refresh`) |
| `npm test` | unit tests (Vitest) |
| `npm run test:e2e` | Playwright smoke tests; run `npx playwright install chromium` once first |

Requirements: current Node LTS, npm. TypeScript is strict about unused locals/params and erasable syntax only (`erasableSyntaxOnly`), so no `enum`, no parameter properties.

## Conventions

- Components render; hooks own state and effects; `src/api/` owns network calls; `lib/` is plain helpers; the root `api/` folder is the serverless proxy.
- All browser network calls go through `safeFetch`. All storage goes through `safeStorage`. Do not call `fetch` or `localStorage` directly elsewhere.
- The browser must never call a key-based API directly. Put the call in a function in `api/` (fixed upstream URL, validate every parameter, do not forward upstream error bodies, map statuses so `safeFetch` can classify them) and call that function from `src/api/`. See [API.md](./API.md). Never use a `VITE_` prefix for a secret.
- Anything read from storage is untrusted: validate it (`parseAndValidate`) before use.
- Treat `aborted` as "ignore silently" in every new async hook.
- Keep object and function identities stable (`useMemo`, `useCallback`) when they feed another hook's dependency array. An unstable `cityCoords` once caused an infinite refetch loop.
- User-facing errors need a `message` and a `retryHint`. No generic messages.
- Internal units: Celsius and m/s. Convert only when rendering.
- Time: use the city's UTC offset, never the browser timezone, for anything about a city's day.
- No UI library, no new runtime dependencies without a reason.
- Add a unit test for any new pure logic (validators, time handling, error mapping) and an e2e scenario for any new user flow. See [TESTING.md](./TESTING.md).
- Touch targets at least 44 px, visible focus styles, labels on inputs, colours from the CSS tokens.

## Pitfalls

- The service worker only exists in the production build. A stale worker can serve old files; use DevTools > Application > Service workers > Unregister, and clear the `weather-api` cache when testing offline.
- Changing `.env` requires restarting `dev` or `preview` (the keys are read at startup).
- Every file in `api/` is deployed as a function unless its name starts with `_`. Name helpers and tests `_something.ts`, like `_shared.ts` and `_proxy.test.ts`.
- If `/api/...` returns `server_misconfigured` (HTTP 500), the key is missing: check `.env` and restart.
- `public/sw-reminder.js` is plain JS with no access to `import.meta.env` and no imports.
- OpenWeatherMap keys can take time to activate; the proxy passes on the 401 and the app falls back to Open-Meteo meanwhile.
- GeoDB free plan is 1 request per second, so avoid scripts that hammer the search.

## Commits

Prefer one commit per concern (feature, fix, docs). Describe the why in the message body when the fix is non-obvious (timezone, identity, abort handling).