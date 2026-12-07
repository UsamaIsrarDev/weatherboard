// Starts with "_" so Vercel does not deploy this file as a function.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET as getCities } from './cities.ts'
import { GET as getWeather } from './weather.ts'

const OWM_KEY = 'test-owm-secret'
const RAPID_KEY = 'test-rapid-secret'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubEnv('OWM_API_KEY', OWM_KEY)
  vi.stubEnv('RAPIDAPI_KEY', RAPID_KEY)
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  fetchMock.mockResolvedValue(new Response('{"ok":true}', { status: 200 }))
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  fetchMock.mockReset()
})

const call = (fn: (r: Request) => Promise<Response>, query: string) =>
  fn(new Request(`http://localhost/api/x?${query}`))

describe('/api/weather', () => {
  it('forwards a valid current-weather request with the server key and metric units', async () => {
    const res = await call(getWeather, 'type=current&lat=24.86&lon=67.01')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })

    const url = new URL(String(fetchMock.mock.calls[0][0]))
    expect(url.origin + url.pathname).toBe('https://api.openweathermap.org/data/2.5/weather')
    expect(url.searchParams.get('appid')).toBe(OWM_KEY)
    expect(url.searchParams.get('units')).toBe('metric')
    expect(url.searchParams.get('lat')).toBe('24.86')
  })

  it('uses the forecast endpoint for type=forecast', async () => {
    await call(getWeather, 'type=forecast&lat=1&lon=2')
    expect(String(fetchMock.mock.calls[0][0])).toContain('/data/2.5/forecast?')
  })

  it('caches successful responses at the edge for 5 minutes', async () => {
    const res = await call(getWeather, 'type=current&lat=1&lon=2')
    expect(res.headers.get('cache-control')).toContain('s-maxage=300')
  })

  it.each([
    ['unknown type', 'type=evil&lat=1&lon=1'],
    ['missing type', 'lat=1&lon=1'],
    ['missing lat', 'type=current&lon=1'],
    ['empty lon', 'type=current&lat=1&lon='],
    ['non-numeric lat', 'type=current&lat=abc&lon=1'],
    ['lat out of range', 'type=current&lat=91&lon=1'],
    ['lon out of range', 'type=current&lat=1&lon=-181'],
  ])('rejects bad input with 400 and never calls upstream: %s', async (_name, query) => {
    const res = await call(getWeather, query)
    expect(res.status).toBe(400)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('answers 500 when the server key is missing, without calling upstream', async () => {
    vi.stubEnv('OWM_API_KEY', '')
    const res = await call(getWeather, 'type=current&lat=1&lon=2')
    expect(res.status).toBe(500)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('/api/cities', () => {
  it('forwards a valid search with the RapidAPI headers and fixed sort/types', async () => {
    const res = await call(getCities, 'namePrefix=kar&limit=5')
    expect(res.status).toBe(200)

    const [rawUrl, init] = fetchMock.mock.calls[0]
    const url = new URL(String(rawUrl))
    expect(url.origin + url.pathname).toBe('https://wft-geo-db.p.rapidapi.com/v1/geo/cities')
    expect(url.searchParams.get('namePrefix')).toBe('kar')
    expect(url.searchParams.get('sort')).toBe('-population')
    expect(url.searchParams.get('types')).toBe('CITY')
    expect(init?.headers).toMatchObject({ 'x-rapidapi-key': RAPID_KEY })
  })

  it('does not let the browser override sort or types', async () => {
    await call(getCities, 'namePrefix=kar&sort=name&types=ADM1')
    const url = new URL(String(fetchMock.mock.calls[0][0]))
    expect(url.searchParams.get('sort')).toBe('-population')
    expect(url.searchParams.get('types')).toBe('CITY')
  })

  it('defaults limit to 5', async () => {
    await call(getCities, 'namePrefix=kar')
    expect(new URL(String(fetchMock.mock.calls[0][0])).searchParams.get('limit')).toBe('5')
  })

  it.each([
    ['too short', 'namePrefix=k'],
    ['missing', ''],
    ['too long', `namePrefix=${'a'.repeat(61)}`],
    ['limit 0', 'namePrefix=kar&limit=0'],
    ['limit 11', 'namePrefix=kar&limit=11'],
    ['limit not a number', 'namePrefix=kar&limit=abc'],
    ['limit fractional', 'namePrefix=kar&limit=2.5'],
  ])('rejects bad input with 400: %s', async (_name, query) => {
    const res = await call(getCities, query)
    expect(res.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('caches successful responses at the edge for 1 hour', async () => {
    const res = await call(getCities, 'namePrefix=kar')
    expect(res.headers.get('cache-control')).toContain('s-maxage=3600')
  })

  it('answers 500 when the server key is missing', async () => {
    vi.stubEnv('RAPIDAPI_KEY', '')
    expect((await call(getCities, 'namePrefix=kar')).status).toBe(500)
  })
})

describe('upstream failure mapping (so the browser safeFetch keeps working)', () => {
  it.each([
    [401, 401, 'upstream_auth'],
    [403, 403, 'upstream_auth'],
    [429, 429, 'upstream_rate_limited'],
    [500, 502, 'upstream_error'],
    [503, 502, 'upstream_error'],
    [404, 502, 'upstream_error'],
  ])('upstream %i becomes %i', async (upstream, expected, code) => {
    fetchMock.mockResolvedValue(new Response('{"leak":"x"}', { status: upstream }))
    const res = await call(getWeather, 'type=current&lat=1&lon=2')
    expect(res.status).toBe(expected)
    expect(await res.json()).toEqual({ error: code })
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('never forwards the upstream error body, and never leaks a key', async () => {
    fetchMock.mockResolvedValue(
      new Response(`bad request for appid=${OWM_KEY}`, { status: 400 }),
    )
    const res = await call(getWeather, 'type=current&lat=1&lon=2')
    expect(await res.text()).not.toContain(OWM_KEY)
  })

  it('answers 504 on an upstream timeout', async () => {
    fetchMock.mockRejectedValue(new DOMException('timed out', 'TimeoutError'))
    const res = await call(getCities, 'namePrefix=kar')
    expect(res.status).toBe(504)
    expect(await res.json()).toEqual({ error: 'upstream_timeout' })
  })

  it('answers 502 when upstream is unreachable', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'))
    const res = await call(getWeather, 'type=current&lat=1&lon=2')
    expect(res.status).toBe(502)
  })

  it('does not put the key into server logs', async () => {
    fetchMock.mockRejectedValue(new TypeError(`fetch failed for appid=${OWM_KEY}`))
    await call(getWeather, 'type=current&lat=1&lon=2')
    const logged = JSON.stringify(vi.mocked(console.error).mock.calls)
    expect(logged).not.toContain(OWM_KEY)
  })
})