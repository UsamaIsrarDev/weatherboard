# Features and where they live

| # | Requirement | Implementation | Main files |
| --- | --- | --- | --- |
| 01 | City search with autocomplete | 200 ms debounce, `AbortController`, per-query in-memory cache, 2-char minimum, ARIA combobox (arrow keys, Enter, Escape), loading / no-results / error states with Retry | `hooks/useCitySearch.ts`, `components/CitySearch.tsx`, `src/api/searchCities.ts`, proxy: root `api/cities.ts` |
| 02 | Weather display | Current temp, humidity, wind, icon, plus 5-day forecast; loading skeleton; specific error text; note when fallback source was used | `src/api/getWeather.ts`, `src/api/openMeteo.ts`, `src/api/forecastUtils.ts`, `hooks/useWeather.ts`, `components/WeatherPanel.tsx`, proxy: root `api/weather.ts` |
| 03 | Form validation | Validated on blur as well as on submit; messages say what failed and what to do | `components/CitySearch.tsx`, `types/errors.ts` |
| 04 | Favourites (max 5) | `localStorage` with validation and cross-tab sync; native `<dialog>` confirm before removal; in-memory fallback with a visible note | `hooks/useFavourites.ts`, `components/FavouritesPanel.tsx`, `lib/safeStorage.ts` |
| 05 | PWA | Manifest (192, 512, maskable icons), precache, `NetworkFirst` runtime cache for weather, last city restored, offline banner | `vite.config.ts`, `hooks/useLastCity.ts`, `hooks/useOnlineStatus.ts`, `components/OfflineBanner.tsx` |
| 06 | Push notifications | Daily reminder with explanation before the permission prompt; in-page scheduler plus Periodic Background Sync | `hooks/useReminder.ts`, `lib/reminderSettings.ts`, `public/sw-reminder.js`, `components/ReminderPanel.tsx` |
| 07 | Responsive design | Mobile-first, no horizontal scroll, touch targets at least 44 px | `index.css`, `App.css`, component CSS |

## Behaviour details worth knowing

- **Debounce is 200 ms, not 300 ms.** The requirement is that results appear within 300 ms of the user pausing; network time adds to the debounce, so 300 ms could never meet it.
- **Daily forecast.** Exactly 5 cards starting with "Today". Today's min/max covers only the remaining slots. A partial 6th day is dropped, and a later day with fewer than 3 slots is skipped. The dominant condition prefers daytime slots (06:00-18:00 city-local).
- **Selecting a city does not trigger a new search.** `CitySearch` keeps the displayed text and the searched text separate.
- **Favourite id** is `lat.toFixed(2),lon.toFixed(2)`, so the same city saved twice is detected as a duplicate.
- **Limit message.** Saving a 6th city shows "You can save up to 5 cities. Remove one to add another." Removal happens only in the favourites panel, after confirmation.
- **Auto-retry.** When the browser goes back online and the weather is in an error state, `App` calls `retry()` once.