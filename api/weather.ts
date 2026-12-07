/**
 * GET /api/weather?type=current|forecast&lat=24.86&lon=67.01
 *
 * Proxies the OpenWeatherMap free endpoints (/data/2.5/weather and /forecast).
 * The key lives in the server-only env var OWM_API_KEY.
 */
import { badRequest, forward, missingKey } from './_shared.ts'

const OWM_BASE = 'https://api.openweathermap.org/data/2.5'
const ENDPOINTS = { current: 'weather', forecast: 'forecast' } as const

function parseCoord(raw: string | null, min: number, max: number) {
  if (raw === null || raw.trim() === '') return null
  const n = Number(raw)
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

export async function GET(request: Request): Promise<Response> {
  const key = process.env.OWM_API_KEY
  if (!key) return missingKey('OWM_API_KEY')

  const { searchParams } = new URL(request.url)

  const type = searchParams.get('type')
  if (type !== 'current' && type !== 'forecast') {
    return badRequest('type must be "current" or "forecast".')
  }
  const lat = parseCoord(searchParams.get('lat'), -90, 90)
  const lon = parseCoord(searchParams.get('lon'), -180, 180)
  if (lat === null || lon === null) {
    return badRequest('lat (-90..90) and lon (-180..180) are required numbers.')
  }

  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    units: 'metric',
    appid: key,
  })

  // 5 min edge cache: many users of the same city share one upstream call.
  return forward(
    `${OWM_BASE}/${ENDPOINTS[type]}?${params}`,
    {},
    'public, s-maxage=300, stale-while-revalidate=600',
  )
}