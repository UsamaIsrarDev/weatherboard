import { describe, expect, it } from 'vitest'
import { groupSlotsToDays } from './forecastUtils'
import type { ForecastSlot, WeatherCondition } from '../types'

const HOUR = 3600
const TOKYO = 9 * HOUR
const NEW_YORK = -5 * HOUR

function slot(
  timestamp: number,
  overrides: Partial<ForecastSlot> = {},
): ForecastSlot {
  return {
    timestamp,
    tempC: 20,
    condition: 'clear',
    description: 'clear sky',
    precipMm: 0,
    source: 'owm',
    ...overrides,
  }
}

/** n slots, `stepHours` apart, starting at a UTC instant. */
function series(
  startIsoUtc: string,
  n: number,
  stepHours: number,
  make: (i: number, ts: number) => Partial<ForecastSlot> = () => ({}),
): ForecastSlot[] {
  const start = Date.parse(startIsoUtc) / 1000
  return Array.from({ length: n }, (_, i) => {
    const ts = start + i * stepHours * HOUR
    return slot(ts, make(i, ts))
  })
}

describe('groupSlotsToDays', () => {
  it('returns an empty list for no slots', () => {
    expect(groupSlotsToDays([], 0)).toEqual([])
  })

  it('shows exactly 5 days for 40 OWM slots, first one labelled Today', () => {
    // 09:00 UTC = 18:00 in Tokyo, so the first local day is partial (2 slots)
    const slots = series('2026-11-28T09:00:00Z', 40, 3)
    const days = groupSlotsToDays(slots, TOKYO)

    expect(days).toHaveLength(5)
    expect(days.map((d) => d.label)).toEqual([
      'Today',
      'Sun',
      'Mon',
      'Tue',
      'Wed',
    ])
    expect(days.map((d) => d.date)).toEqual([
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ])
  })

  it('groups by the CITY date, not the UTC date', () => {
    // 23:00 UTC on the 28th is already 08:00 on the 29th in Tokyo
    const slots = series('2026-11-28T23:00:00Z', 8, 3)
    const days = groupSlotsToDays(slots, TOKYO)
    expect(days[0].date).toBe('2026-11-29')
    expect(days[0].label).toBe('Today')
  })

  it('uses the offset in the other direction too (New York)', () => {
    // 03:00 UTC on the 29th is 22:00 on the 28th in New York
    const slots = series('2026-11-29T03:00:00Z', 8, 3)
    const days = groupSlotsToDays(slots, NEW_YORK)
    expect(days[0].date).toBe('2026-11-28')
  })

  it('computes min, max and precipitation from the slots of that day only', () => {
    const slots = series('2026-11-28T00:00:00Z', 8, 3, (i) => ({
      tempC: 10 + i,
      precipMm: i === 2 ? 1.5 : i === 5 ? 0.5 : 0,
    }))
    const [today] = groupSlotsToDays(slots, 0)
    expect(today.minTempC).toBe(10)
    expect(today.maxTempC).toBe(17)
    expect(today.precipMm).toBeCloseTo(2.0)
  })

  it('never shows a later day that has fewer than 3 slots', () => {
    // day 1: 8 slots, day 2: 8 slots, day 3: only 2 slots
    const slots = series('2026-11-28T00:00:00Z', 18, 3)
    const days = groupSlotsToDays(slots, 0)
    expect(days.map((d) => d.date)).toEqual(['2026-11-28', '2026-11-29'])
  })

  it('always shows the first day, even if it is partial', () => {
    const slots = series('2026-11-28T21:00:00Z', 1, 3)
    const days = groupSlotsToDays(slots, 0)
    expect(days).toHaveLength(1)
    expect(days[0].label).toBe('Today')
  })

  it('prefers daytime slots (06:00-18:00 local) for the dominant condition', () => {
    // 3 rainy night slots, 1 clear daytime slot -> daytime wins
    const conditions: Record<number, WeatherCondition> = {
      0: 'rain', // 00:00
      3: 'rain', // 03:00
      12: 'clear', // 12:00 (day)
      21: 'rain', // 21:00
    }
    const slots = Object.entries(conditions).map(([hour, condition]) =>
      slot(Date.parse('2026-11-28T00:00:00Z') / 1000 + Number(hour) * HOUR, {
        condition,
      }),
    )
    const [today] = groupSlotsToDays(slots, 0)
    expect(today.condition).toBe('clear')
  })

  it('falls back to all slots when there are no daytime slots', () => {
    const slots = series('2026-11-28T19:00:00Z', 3, 1, () => ({
      condition: 'mist' as const,
    }))
    const [today] = groupSlotsToDays(slots, 0)
    expect(today.condition).toBe('mist')
  })

  it('picks the most frequent daytime condition', () => {
    const base = Date.parse('2026-11-28T00:00:00Z') / 1000
    const slots = [
      slot(base + 6 * HOUR, { condition: 'clouds' }),
      slot(base + 9 * HOUR, { condition: 'rain' }),
      slot(base + 12 * HOUR, { condition: 'rain' }),
      slot(base + 15 * HOUR, { condition: 'clouds' }),
      slot(base + 16 * HOUR, { condition: 'rain' }),
    ]
    const [today] = groupSlotsToDays(slots, 0)
    expect(today.condition).toBe('rain')
  })
})
