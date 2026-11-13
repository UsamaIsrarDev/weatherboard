import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // manifest will be fleshed out when UI work begins
      manifest: {
        name: 'WeatherBoard',
        short_name: 'WeatherBoard',
        description: 'A calm, minimal weather dashboard',
        theme_color: '#3b82f6',
        background_color: '#f5f7fa',
        display: 'standalone',
        icons: [
          { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // Cache API responses for offline support (configure per-route later)
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
      },
    }),
  ],
})
