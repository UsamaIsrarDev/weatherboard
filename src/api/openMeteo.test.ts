import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  cityLocalToUnix,
  fetchOpenMeteo,
  wmoDescription,
  wmoToCondition,
} from './openMeteo'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('cityLocalToUnix', () => {
  it('converts a city-local string to the real unix time (Tokyo, +9h)', () => {
    // 23:00 in Tokyo is 14:00 UTC
    expect(cityLocalToUnix('2026-11-28T23:00', 9 * 3600)).toBe(
      Date.UTC(2026, 10, 28, 14, 0) / 1000,
    )
  })

  it('handles negative offsets (New York, -5h)', () => {
    // 08:00 in New York is 13:00 UTC
    expect(cityLocalToUnix('2026-11-28T08:00', -5 * 3600)).toBe(
      Date.UTC(2026, 10, 28, 13, 0) / 1000,
    )
  })

  it('does not depend on the browser timezone for offset 0', () => {
    expect(cityLocalToUnix('2026-01-01T00:00', 0)).toBe(
      Date.UTC(2026, 0, 1) / 1000,
    )
  })
})

describe('wmoToCondition', () => {
  it.each([
    [0, 'clear'],
    [1, 'clear'],
    [2, 'clouds'],
    [3, 'clouds'],
    [45, 'mist'],
    [53, 'drizzle'],
    [63, 'rain'],
    [75, 'snow'],
    [81, 'rain'],
    [86, 'snow'],
    [95, 'thunderstorm'],
    [150, 'unknown'],
  ])('maps WMO code %i to %s', (code, expected) => {
    expect(wmoToCondition(code)).toBe(expected)
  })
})

describe('wmoDescription', () => {
  it('returns text for known codes and a safe fallback otherwise', () => {
    expect(wmoDescription(0)).toBe('clear sky')
    expect(wmoDescription(999)).toBe('unknown conditions')
  })
})

describe('fetchOpenMeteo', () => {
  function mockResponse() {
    // Tokyo (+9h), "now" is 15:00 local on 2026-11-28, hourly data for 6 days from 00:00
    const hourly = Array.from({ length: 144 }, (_, i) => {
      const t = new Date(Date.UTC(2026, 10, 28, 0, 0) + i * 3600_000)
      return t.toISOString().slice(0, 16)
    })
    return {
      utc_offset_seconds: 9 * 3600,
      current: {
        time: '2026-11-28T15:00',
        temperature_2m: 18.4,
        apparent_temperature: 17.0,
        relative_humidity_2m: 55,
        wind_speed_10m: 3.2,
        weather_code: 2,
        is_day: 1,
      },
      hourly: {
        time: hourly,
        temperature_2m: hourly.map((t) => Number(t.slice(11, 13))), // temp = local hour
        weather_code: hourly.map(() => 2),
        precipitation: hourly.map(() => 0),
      },
    }
  }

  it('maps the response, keeps only remaining hours for Today, and reports the source', async () => {
    vi.stubGlobal('navigator', { onLine: true })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(mockResponse()))),
    )

    const result = await fetchOpenMeteo(35.68, 139.69)

    expect(result.error).toBeUndefined()
    expect(result.utcOffsetSeconds).toBe(32400)
    expect(result.current?.timestamp).toBe(Date.UTC(2026, 10, 28, 6, 0) / 1000)
    expect(result.current?.condition).toBe('clouds')
    expect(result.current?.isDay).toBe(true)
    expect(result.forecast?.source).toBe('open-meteo')

    const days = result.forecast!.days
    expect(days).toHaveLength(5)
    expect(days[0].label).toBe('Today')
    // Today only covers 15:00-23:00 local, so min is 15 and max is 23
    expect(days[0].minTempC).toBe(15)
    expect(days[0].maxTempC).toBe(23)
  })

  it('returns the typed error when the request fails', async () => {
    vi.stubGlobal('navigator', { onLine: true })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 500 })),
    )
    const result = await fetchOpenMeteo(0, 0)
    expect(result.error?.kind).toBe('server')
  })
})
