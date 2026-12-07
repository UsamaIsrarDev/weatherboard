# Deployment (Vercel)

## Steps

1. Push the repository to GitHub and import it in Vercel (framework preset: Vite).
2. Build command `npm run build`, output directory `dist`. Vercel deploys the files in `api/` as serverless functions automatically (files starting with `_` are helpers, not routes).
3. Add two environment variables in Vercel, for **Production and Preview**: `OWM_API_KEY` and `RAPIDAPI_KEY`. Do **not** use a `VITE_` prefix: that would put the key in the public JavaScript. The functions read them at run time, but changes only apply to new deployments, so redeploy after changing them.
4. Deploy, open the URL over HTTPS (required for service workers), and paste it into the README (`Live app`).
5. Check the proxy on the deployed URL (see the checklist below), then run the PWA and reminder items of [TESTING.md](./TESTING.md).

If a key is missing or wrong, nothing crashes: weather falls back to Open-Meteo, and city search shows a specific error with a Retry button.

## Security headers (`vercel.json`)

`vercel.json` in the repository root sets the headers below. The CSP was tested in headless Chromium against the production build: city search and weather through `/api`, the Open-Meteo fallback and service worker registration all worked with no violations, and a direct call from the page to `api.openweathermap.org` was blocked. `style-src-attr 'unsafe-inline'` is needed because `weatherIcons.tsx` sets an inline `style` (opacity). `connect-src` allows only the app itself and Open-Meteo, because OpenWeatherMap and GeoDB are now called by the proxy.

```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://api.open-meteo.com; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" },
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

If you add a new external host that the **browser** calls (another API, fonts, analytics), add it to `connect-src` / the matching directive, otherwise the browser will block it. Hosts that only a serverless function calls do not need to be in the CSP.

## Rotating keys

The keys live only in Vercel's environment variables and in your local `.env`, never in the bundle. To rotate: create a new key in the provider dashboard (OpenWeatherMap or RapidAPI), update `OWM_API_KEY` / `RAPIDAPI_KEY` in Vercel for Production and Preview, redeploy, then delete the old key at the provider. Rotate immediately if a key was ever pasted in a chat, an issue or a shared file.

## Checklist

- [ ] `OWM_API_KEY` and `RAPIDAPI_KEY` set in Vercel (Production and Preview), not committed, and no `VITE_` key variables left
- [ ] `https://<your-app>/api/weather?type=current&lat=24.86&lon=67.01` returns JSON
- [ ] `https://<your-app>/api/cities?namePrefix=kar` returns JSON with a `data` array
- [ ] DevTools > Network while searching: requests go to `/api/...` and Open-Meteo only, never to `api.openweathermap.org` or `wft-geo-db.p.rapidapi.com`
- [ ] Response headers on the page include `Content-Security-Policy`; Console shows no "Refused to..." messages
- [ ] HTTPS URL works, install prompt appears
- [ ] Live URL added to README
- [ ] `.env` is not tracked (`git ls-files | grep .env` returns only `.env.example`)