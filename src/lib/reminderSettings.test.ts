import { describe, expect, it } from 'vitest'
import {
  DEFAULT_REMINDER_SETTINGS,
  getLocalDateString,
  getLocalTimeString,
  isDue,
  parseAndValidate,
  type ReminderSettings,
} from './reminderSettings'

const city = { name: 'Karachi', country: 'Pakistan', lat: 24.86, lon: 67.01 }

const valid: ReminderSettings = {
  enabled: true,
  time: '08:00',
  city,
  lastShownDate: null,
}

// Local-time constructor: the tests do not depend on the machine timezone.
const at = (h: number, m = 0, day = 28) => new Date(2026, 10, day, h, m, 0)

describe('reminder parseAndValidate', () => {
  it('returns defaults for null, empty, invalid JSON and non-objects', () => {
    for (const input of [null, '', 'abc', '42', 'null', '[]']) {
      expect(parseAndValidate(input)).toEqual(DEFAULT_REMINDER_SETTINGS)
    }
  })

  it('round-trips valid settings', () => {
    expect(parseAndValidate(JSON.stringify(valid))).toEqual(valid)
  })

  it('accepts a null city and a stored lastShownDate', () => {
    const s = { ...valid, city: null, lastShownDate: '2026-11-27' }
    expect(parseAndValidate(JSON.stringify(s))).toEqual(s)
  })

  it.each(['24:00', '8:00', '08:60', '0800', '', 'ab:cd', '23:5'])(
    'rejects invalid time "%s"',
    (time) => {
      expect(parseAndValidate(JSON.stringify({ ...valid, time }))).toEqual(
        DEFAULT_REMINDER_SETTINGS,
      )
    },
  )

  it.each(['00:00', '08:00', '12:30', '23:59'])('accepts time "%s"', (time) => {
    expect(parseAndValidate(JSON.stringify({ ...valid, time })).time).toBe(time)
  })

  it('rejects a non-boolean enabled flag', () => {
    expect(
      parseAndValidate(JSON.stringify({ ...valid, enabled: 'yes' })),
    ).toEqual(DEFAULT_REMINDER_SETTINGS)
  })

  it('rejects a malformed city', () => {
    for (const bad of [
      { ...city, lat: 'x' },
      { ...city, name: '' },
      { ...city, country: 1 },
      'Karachi',
    ]) {
      expect(
        parseAndValidate(JSON.stringify({ ...valid, city: bad })),
      ).toEqual(DEFAULT_REMINDER_SETTINGS)
    }
  })

  it('rejects a malformed lastShownDate', () => {
    for (const bad of ['yesterday', '2026-1-1', 20261128]) {
      expect(
        parseAndValidate(JSON.stringify({ ...valid, lastShownDate: bad })),
      ).toEqual(DEFAULT_REMINDER_SETTINGS)
    }
  })

  it('returns a copy, so mutating the result never changes the defaults', () => {
    const a = parseAndValidate(null)
    a.enabled = true
    expect(DEFAULT_REMINDER_SETTINGS.enabled).toBe(false)
  })
})

describe('local date and time helpers', () => {
  it('formats date as YYYY-MM-DD and time as HH:MM with zero padding', () => {
    expect(getLocalDateString(new Date(2026, 0, 5, 3, 4))).toBe('2026-01-05')
    expect(getLocalTimeString(new Date(2026, 0, 5, 3, 4))).toBe('03:04')
  })
})

describe('isDue', () => {
  it('is false when disabled', () => {
    expect(isDue(at(9), { ...valid, enabled: false })).toBe(false)
  })

  it('is false without a city', () => {
    expect(isDue(at(9), { ...valid, city: null })).toBe(false)
  })

  it('is false before the reminder time', () => {
    expect(isDue(at(7, 59), valid)).toBe(false)
  })

  it('is true at and after the reminder time', () => {
    expect(isDue(at(8, 0), valid)).toBe(true)
    expect(isDue(at(15, 0), valid)).toBe(true)
  })

  it('is false once it has been shown today', () => {
    expect(isDue(at(9), { ...valid, lastShownDate: '2026-11-28' })).toBe(false)
  })

  it('is true again the next day', () => {
    expect(
      isDue(at(9, 0, 29), { ...valid, lastShownDate: '2026-11-28' }),
    ).toBe(true)
  })
})
