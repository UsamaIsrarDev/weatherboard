import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { apiDevProxy } from './vite-api-dev.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    apiDevProxy(), // serves /api/* locally (same code Vercel runs)
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'WeatherBoard',
        short_name: 'WeatherBoard',
        description: 'A calm, minimal weather dashboard',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#3b82f6',
        background_color: '#f5f7fa',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        importScripts: ['sw-reminder.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        // Opening /api/... in the address bar must hit the function, not the app shell.
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Our own weather proxy (OpenWeatherMap) and Open-Meteo. City search
            // (/api/cities) is deliberately not cached. This function is copied
            // into the service worker, so it must not use anything outside itself.
            urlPattern: ({ url, sameOrigin }: { url: URL; sameOrigin: boolean }) =>
              (sameOrigin && url.pathname === '/api/weather') ||
              (url.origin === 'https://api.open-meteo.com' && url.pathname === '/v1/forecast'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'weather-api',
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 4,
                maxAgeSeconds: 7 * 24 * 60 * 60, // 7 days
              },
              cacheableResponse: {
                statuses: [200],
              },
            },
          },
        ],
      },
    }),
  ],
})