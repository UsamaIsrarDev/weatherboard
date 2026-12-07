import type { Page, Route } from '@playwright/test'

// Open-Meteo is the only API the browser still calls cross-origin, so it needs CORS headers.
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
}

type Mode = 'ok' | number // 'ok' or an HTTP status to return

export interface ApiModes {
  geo?: Mode
  owm?: Mode
  meteo?: Mode
}

const CITIES = [
  { id: 1, city: 'Karachi', country: 'Pakistan', countryCode: 'PK', region: 'Sindh', latitude: 24.86, longitude: 67.01 },
  { id: 2, city: 'Karak', country: 'Pakistan', countryCode: 'PK', region: 'KPK', latitude: 33.12, longitude: 71.09 },
]

function reply(route: Route, mode: Mode, body: unknown) {
  if (route.request().method() === 'OPTIONS') {
    return route.fulfill({ status: 204, headers: CORS })
  }
  if (mode === 'ok') {
    return route.fulfill({ status: 200, headers: CORS, json: body })
  }
  return route.fulfill({ status: mode, headers: CORS, json: {} })
}

function owmCurrent() {
  const now = Math.floor(Date.now() / 1000)
  return {
    dt: now,
    main: { temp: 24.3, feels_like: 25.1, humidity: 61 },
    wind: { speed: 4.2 },
    weather: [{ id: 801, main: 'Clouds', description: 'few clouds' }],
    sys: { sunrise: now - 6 * 3600, sunset: now + 6 * 3600 },
    timezone: 18000,
  }
}

function owmForecast() {
  const now = Math.floor(Date.now() / 1000)
  return {
    city: { timezone: 18000 },
    list: Array.from({ length: 40 }, (_, i) => ({
      dt: now + i * 3 * 3600,
      main: { temp: 20 + (i % 8), feels_like: 20, humidity: 60 },
      weather: [{ id: 800, main: 'Clear', description: 'clear sky' }],
    })),
  }
}

function meteo() {
  const start = Date.now() - (Date.now() % 3600_000)
  const hourly = Array.from({ length: 144 }, (_, i) =>
    new Date(start - 24 * 3600_000 + i * 3600_000).toISOString().slice(0, 16),
  )
  // The mock pretends the city is in UTC, so city-local time equals UTC.
  return {
    utc_offset_seconds: 0,
    current: {
      time: new Date(start).toISOString().slice(0, 16),
      temperature_2m: 19.5,
      apparent_temperature: 18.2,
      relative_humidity_2m: 48,
      wind_speed_10m: 2.5,
      weather_code: 1,
      is_day: 1,
    },
    hourly: {
      time: hourly,
      temperature_2m: hourly.map(() => 19),
      weather_code: hourly.map(() => 1),
      precipitation: hourly.map(() => 0),
    },
  }
}

/**
 * Mock the weather and geo APIs. Nothing in a test touches the real network.
 *
 * The app calls its own proxy (/api/cities, /api/weather) for GeoDB and
 * OpenWeatherMap, so those two are mocked at the proxy URLs. The proxy replies
 * with the upstream JSON unchanged, so the bodies below are the raw API shapes.
 * Open-Meteo is still called directly by the browser.
 *
 * Any request to a third-party key-based host fails the test: the keys must
 * never be sent from the browser again.
 */
export async function mockApis(page: Page, modes: ApiModes = {}) {
  const { geo = 'ok', owm = 'ok', meteo: meteoMode = 'ok' } = modes

  await page.route(
    (url) => url.pathname === '/api/cities',
    (route) => reply(route, geo, { data: CITIES }),
  )
  await page.route(
    (url) => url.pathname === '/api/weather' && url.searchParams.get('type') === 'current',
    (route) => reply(route, owm, owmCurrent()),
  )
  await page.route(
    (url) => url.pathname === '/api/weather' && url.searchParams.get('type') === 'forecast',
    (route) => reply(route, owm, owmForecast()),
  )
  await page.route('https://api.open-meteo.com/v1/forecast*', (route) =>
    reply(route, meteoMode, meteo()),
  )

  // Guard: the browser must not talk to the key-based providers directly.
  await page.route(/api\.openweathermap\.org|wft-geo-db\.p\.rapidapi\.com/, (route) => {
    throw new Error(`Browser called a key-based API directly: ${route.request().url()}`)
  })
}

/** Type in the search box and pick the first suggestion. */
export async function searchAndSelect(page: Page, text = 'kar') {
  const box = page.getByRole('combobox', { name: 'City search' })
  await box.fill(text)
  await page.getByRole('option').first().click()
}