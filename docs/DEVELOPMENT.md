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
VITE_OWM_API_KEY=your OpenWeatherMap key
VITE_RAPIDAPI_KEY=your RapidAPI key (subscribe to GeoDB Cities "Basic")
```

`.env` is git-ignored. Never commit it.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | dev server (no service worker) |
| `npm run build` | `tsc -b` then `vite build` |
| `npm run preview` | serve `dist/` on :4173; needed to test PWA, offline, reminders |
| `npm run lint` | ESLint (flat config, `typescript-eslint`, `react-hooks`, `react-refresh`) |
| `npm test` | unit tests (Vitest) |
| `npm run test:e2e` | Playwright smoke tests; run `npx playwright install chromium` once first |

Requirements: current Node LTS, npm. TypeScript is strict about unused locals/params and erasable syntax only (`erasableSyntaxOnly`), so no `enum`, no parameter properties.

## Conventions

- Components render; hooks own state and effects; `api/` owns network calls; `lib/` is plain helpers.
- All network calls go through `safeFetch`. All storage goes through `safeStorage`. Do not call `fetch` or `localStorage` directly elsewhere.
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
- Changing `.env` requires restarting `dev` or rebuilding.
- `public/sw-reminder.js` is plain JS with no access to `import.meta.env` and no imports.
- OpenWeatherMap keys can take time to activate; the app will fall back to Open-Meteo meanwhile.
- GeoDB free plan is 1 request per second, so avoid scripts that hammer the search.

## Commits

Prefer one commit per concern (feature, fix, docs). Describe the why in the message body when the fix is non-obvious (timezone, identity, abort handling).
