import { describe, expect, it } from 'vitest'
import { parseAndValidateLastCity } from './useLastCity'

const city = {
  name: 'Tokyo',
  country: 'Japan',
  countryCode: 'JP',
  lat: 35.68,
  lon: 139.69,
}

describe('parseAndValidateLastCity', () => {
  it.each([
    ['null', null],
    ['invalid JSON', '{oops'],
    ['an array', '[]'],
    ['a string', '"Tokyo"'],
    ['missing name', JSON.stringify({ ...city, name: undefined })],
    ['blank name', JSON.stringify({ ...city, name: '  ' })],
    ['lat as string', JSON.stringify({ ...city, lat: '35.68' })],
    ['missing lon', JSON.stringify({ ...city, lon: undefined })],
  ])('returns null for %s', (_label, input) => {
    expect(parseAndValidateLastCity(input)).toBeNull()
  })

  it('returns the city when valid', () => {
    expect(parseAndValidateLastCity(JSON.stringify(city))).toEqual(city)
  })

  it('defaults countryCode to an empty string', () => {
    const result = parseAndValidateLastCity(
      JSON.stringify({ ...city, countryCode: undefined }),
    )
    expect(result?.countryCode).toBe('')
  })
})
