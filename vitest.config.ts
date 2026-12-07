import { defineConfig } from 'vitest/config'

// Kept separate from vite.config.ts so the PWA plugin is not loaded for unit tests.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'api/**/*.test.ts'],
  },
})