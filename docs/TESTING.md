# Testing

There are **no automated tests**. Behaviour is verified manually, plus ad-hoc checks of storage validation, forecast time handling and the service worker logic. `npm run build` (type-check + bundle) passes.

## Automated checks you can run

```bash
npm run build            # tsc -b && vite build
npm run lint             # currently reports findings, see KNOWN-ISSUES.md
npm audit --omit=dev     # runtime dependencies
```

## Manual checklist (about 15 minutes)

Use `npm run build && npm run preview` for items marked (prod).

**Search**
- [ ] Type "k": nothing happens. Type "ka": loading, then up to 5 results.
- [ ] Arrow keys move, Enter selects, Escape closes.
- [ ] Gibberish query shows "No cities found..." with a hint.
- [ ] Clear the field and blur: "Enter a city name to search".
- [ ] Select a city: no phantom "No cities found" appears.

**Weather**
- [ ] Skeleton, then current conditions and exactly 5 cards, first labelled "Today".
- [ ] Block `api.openweathermap.org` in DevTools: Open-Meteo data shows with the fallback note.
- [ ] Pick a city far from your timezone (Tokyo): day labels and temps look sane.

**Favourites**
- [ ] Save, reload: still there. Save a 6th: limit message.
- [ ] Remove button opens the dialog; Escape cancels; Remove deletes.
- [ ] Put `weatherboard:favourites` = `abc`, `{"a":1}`, 7 valid items: app does not crash, at most 5 loaded.
- [ ] Block site data in the browser: favourites work, note says they will not be saved.

**PWA / offline (prod)**
- [ ] Application > Manifest shows 3 icons; install prompt is available.
- [ ] After one reload, `weather-api` cache exists.
- [ ] Offline + reload shows weather and the banner with city-local observed time.
- [ ] Delete `weather-api`, offline + reload: "will load once you're back online".
- [ ] Go back online while an error is shown: automatic retry.

**Reminder (prod)**
- [ ] Explanation card appears before the browser prompt.
- [ ] "Send test notification" shows a notification.
- [ ] Set the time 2 minutes ahead and keep the tab open: notification arrives.
- [ ] Set a time that already passed: nothing fires immediately.
- [ ] Block notifications in site settings: blocked message, rest of the app works.
- [ ] Console: read `caches.open('weatherboard-settings')` -> `/__reminder-settings` and see the 4 fields.

**Layout**
- [ ] 375, 768, 1280 px: no horizontal scroll; buttons at least 44 px.

## Suggested automated tests (not written)

Unit tests (Vitest) for: `groupSlotsToDays`, `cityLocalToUnix`, the three `parseAndValidate` functions, `isDue` / `scheduleFromNow` / fire window, and `safeFetch` error mapping. A Playwright smoke test with mocked API routes for search -> weather -> favourite.
