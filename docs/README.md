# WeatherBoard documentation

Index of the project documentation. Start with the root [README](../README.md) for the overview and quick start.

| File | Read it when you want to... |
| --- | --- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | understand the folder layout, data flow and key design decisions |
| [FEATURES.md](./FEATURES.md) | see how each of the 7 requirements is implemented and where the code lives |
| [API.md](./API.md) | know which external APIs are used, how the serverless proxy keeps the keys off the browser, their limits, and how fallback works |
| [ERROR-HANDLING.md](./ERROR-HANDLING.md) | see the typed error model and which message each failure produces |
| [PWA-AND-OFFLINE.md](./PWA-AND-OFFLINE.md) | understand the manifest, service worker and offline behaviour |
| [REMINDERS.md](./REMINDERS.md) | understand the daily reminder (the two "alarms") and its limits |
| [TESTING.md](./TESTING.md) | run the manual test checklist before a demo or release |
| [DEPLOYMENT.md](./DEPLOYMENT.md) | deploy to Vercel, set env vars, add security headers |
| [DEVELOPMENT.md](./DEVELOPMENT.md) | set up locally, follow conventions, avoid known pitfalls |
| [KNOWN-ISSUES.md](./KNOWN-ISSUES.md) | see verified open issues and the roadmap |
| [../SECURITY.md](../SECURITY.md) | threat model, secrets handling, CSP, reporting |

_Facts in these documents were checked against the code on 2026-11-28 (build, lint, `npm audit --omit=dev`, and a headless-browser run with the CSP from SECURITY.md). The API proxy changes were checked again on 2026-12-07 (type-check, lint, unit and e2e tests, production build, and a headless-browser run with the CSP from `vercel.json`); the proxy has not yet been run against the live OpenWeatherMap and GeoDB APIs._