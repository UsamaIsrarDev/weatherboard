import { describe, expect, it } from 'vitest'
import {
  hasPassedToday,
  isWithinFireWindow,
  scheduleFromNow,
} from './useReminder'
import { isDue, type ReminderSettings } from '../lib/reminderSettings'

const base: ReminderSettings = {
  enabled: true,
  time: '08:00',
  city: { name: 'Karachi', country: 'Pakistan', lat: 24.86, lon: 67.01 },
  lastShownDate: null,
}

const at = (h: number, m = 0) => new Date(2026, 10, 28, h, m, 0)

describe('hasPassedToday', () => {
  it('compares against the local time of day', () => {
    expect(hasPassedToday('08:00', at(7, 59))).toBe(false)
    expect(hasPassedToday('08:00', at(8, 0))).toBe(true)
    expect(hasPassedToday('08:00', at(15, 0))).toBe(true)
  })

  it('is false for an invalid time string', () => {
    expect(hasPassedToday('', at(15))).toBe(false)
    expect(hasPassedToday('25:00', at(15))).toBe(false)
  })
})

describe('isWithinFireWindow (15 minutes after the chosen time)', () => {
  it.each([
    [7, 59, false],
    [8, 0, true],
    [8, 14, true],
    [8, 15, false],
    [15, 0, false],
  ])('at %i:%i -> %s', (h, m, expected) => {
    expect(isWithinFireWindow('08:00', at(h, m))).toBe(expected)
  })

  it('is false for an invalid time', () => {
    expect(isWithinFireWindow('nope', at(8, 0))).toBe(false)
  })
})

describe('scheduleFromNow (the "fires immediately" bug)', () => {
  it('enabling at 15:00 with an 08:00 reminder defers to tomorrow', () => {
    const next = scheduleFromNow(base, at(15, 0))
    expect(next.lastShownDate).toBe('2026-11-28')
    expect(isDue(at(15, 0), next)).toBe(false)
  })

  it('enabling at 07:58 with an 08:00 reminder still fires today', () => {
    const next = scheduleFromNow(base, at(7, 58))
    expect(next.lastShownDate).toBeNull()
    expect(isDue(at(8, 0), next)).toBe(true)
  })

  it('does not change the other settings', () => {
    const next = scheduleFromNow({ ...base, lastShownDate: '2026-11-20' }, at(7, 0))
    expect(next.enabled).toBe(true)
    expect(next.time).toBe('08:00')
    expect(next.city).toEqual(base.city)
    expect(next.lastShownDate).toBeNull()
  })
})
