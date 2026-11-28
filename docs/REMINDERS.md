# Daily weather reminder

Requirement 06 without a backend. A browser cannot show a notification at an exact time by itself; that needs a push server (Web Push with VAPID keys). This app uses two best-effort "alarms" instead and says so in the UI and README.

## The two alarms

| | Alarm A: in-page scheduler | Alarm B: Periodic Background Sync |
| --- | --- | --- |
| Runs in | the page (`useReminder`) | the service worker (`public/sw-reminder.js`) |
| When | every 30 s while the app is open (background tabs included) | when the browser decides; Chromium only, installed app |
| Fires if | `isDue()` and within **15 minutes after** the chosen time | enabled, current time >= reminder time, not yet shown today |
| Weather source | Open-Meteo | Open-Meteo (no key available in `public/`) |

The panel tells the user which case applies: if `periodicSync` is supported it says reminders can arrive when the app is closed but timing is chosen by the browser; otherwise reminders only appear while WeatherBoard is open.

## Settings and sharing them with the worker

Settings: `{ enabled, time: "HH:MM" (user local), city, lastShownDate: "YYYY-MM-DD" }`.

- Page copy: `localStorage` key `weatherboard:reminder` (validated by `parseAndValidate`).
- Worker copy: Cache API, cache `weatherboard-settings`, key `/__reminder-settings`. The worker cannot read `localStorage`, so the page mirrors every change (`mirrorToServiceWorker`).
- On mount the page reads the cache and adopts a newer `lastShownDate` written by the worker.

## Permission flow

1. User opens "Daily reminder". An explanation card appears first.
2. Only **Continue** calls `Notification.requestPermission()`.
3. States: `default` (card), `granted` (time input, Save, Send test, Turn off), `denied` (blocked message, no button, rest of the app unaffected), `unsupported` ("Reminders are not supported in this browser.").

A denied permission cannot be re-requested by code; the user must change it in browser site settings.

## Scheduling rules

- Enabling or changing the time starts from the **next occurrence**: if today's time has passed, `lastShownDate` is set to today so nothing fires until tomorrow.
- Notifications use the tag `weatherboard-daily-YYYY-MM-DD`, so if both alarms fire the same day they replace each other.
- If the weather fetch fails the body is "Check today's weather in {city}".
- Clicking a notification focuses an open app window or opens `/`.

## Known gaps

- The worker has no 15-minute window: if the browser wakes it late in the day it will still show that day's reminder.
- Weather-code to text mapping is duplicated in `useReminder.ts` and `sw-reminder.js` (the worker cannot import app code).
- The reminder city is the one chosen when the reminder was saved or enabled.
- Not tested on Safari/iOS.
