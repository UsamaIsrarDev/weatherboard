# Deployment (Vercel)

## Steps

1. Push the repository to GitHub and import it in Vercel (framework preset: Vite).
2. Build command `npm run build`, output directory `dist`.
3. Add environment variables **before** the first build: `VITE_OWM_API_KEY`, `VITE_RAPIDAPI_KEY`. They are read at build time, so changing them requires a redeploy.
4. Deploy, open the URL over HTTPS (required for service workers), and paste it into the README (`Live app`).
5. Run the PWA and reminder items of [TESTING.md](./TESTING.md) on the deployed URL.

## Optional `vercel.json` with security headers

The CSP below was tested in headless Chromium against the production build: search, weather via the Open-Meteo fallback and service worker registration all worked with no violations. `style-src-attr 'unsafe-inline'` is needed because `weatherIcons.tsx` sets an inline `style` (opacity).

```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://api.openweathermap.org https://api.open-meteo.com https://wft-geo-db.p.rapidapi.com; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" },
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" }
      ]
    },
    {
      "source": "/sw.js",
      "headers": [{ "key": "Cache-Control", "value": "no-cache" }]
    }
  ]
}
```

If you add a new external host (another API, fonts, analytics), add it to `connect-src` / the matching directive, otherwise the browser will block it.

## Rotating keys

Because keys live in the bundle, treat them as public. Restrict them where the provider allows (plan limits, allowed referrers), rotate in the provider dashboard, update the Vercel variables and redeploy.

## Checklist

- [ ] Env vars set in Vercel, not committed
- [ ] HTTPS URL works, install prompt appears
- [ ] Live URL added to README
- [ ] `.env` is not tracked (`git ls-files | grep .env` returns only `.env.example`)
