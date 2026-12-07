# Error handling

The UI never shows a generic "Something went wrong". Every failure is an `AppError` (`src/types/errors.ts`) with a plain-language `message` and a `retryHint`.

## Kinds

| Kind | Produced when | Shown to user? |
| --- | --- | --- |
| `network` | `fetch` rejected while the browser reports online | yes |
| `offline` | `fetch` rejected and `navigator.onLine` is false | yes |
| `timeout` | no response within 8 s (`safeFetch`) | yes |
| `no_results` | GeoDB returned an empty list | yes |
| `rate_limited` | HTTP 429 | yes |
| `invalid_key` | HTTP 401 or 403 (the proxy passes these on when the server key is rejected) | yes |
| `server` | HTTP 5xx, including the 500, 502 and 504 that the proxy returns for a missing key, a failing upstream or an upstream timeout | yes |
| `bad_response` | 2xx but body is not valid JSON | yes |
| `aborted` | caller cancelled (new keystroke, new city, unmount) | **never** |
| `unknown` | any other HTTP status (for example a 400 from the proxy for bad input, or a 404 if the functions are not deployed) or unexpected state | yes |

## `safeFetch` rules

- Returns `{ data }` or `{ error }`; it does not throw.
- Order of checks on a failed `fetch`: caller aborted -> `aborted`; timer fired -> `timeout`; offline -> `offline`; else `network`.
- The caller's `AbortSignal` is forwarded to an internal controller so the timeout and the caller can both cancel.

## Errors from the proxy

The browser only ever talks to `/api/...` and Open-Meteo, so `safeFetch` classifies proxy responses like any other. The proxy maps upstream failures to the statuses in the table above (see the status mapping in [API.md](./API.md)) and never forwards upstream error bodies, so a message such as "GeoDB Cities rejected the API key or access" comes from the status code alone. The `invalid_key` hint tells the user this is a server configuration problem, not something they can fix.

## Hooks

`useCitySearch` and `useWeather` return early without touching state when the error kind is `aborted`. This prevents a stale response from overwriting newer data and prevents false error flashes.

## Fallback interaction

Weather errors that can be recovered by another source (see [API.md](./API.md)) are not shown; the Open-Meteo result is shown instead. Only if the fallback also fails does the user see an error.

## Storage errors

`safeStorage` returns `null` / `false` instead of throwing. `useFavourites` exposes `persistent`; when false the panel shows: "Saving is unavailable in this browser, so your favourites will be lost when you close this tab."