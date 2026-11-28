import { describe, expect, it } from 'vitest'
import { MAX_FAVOURITES, parseAndValidate } from './useFavourites'

const karachi = {
  name: 'Karachi',
  country: 'Pakistan',
  countryCode: 'PK',
  lat: 24.86,
  lon: 67.01,
}

function raw(value: unknown) {
  return JSON.stringify(value)
}

describe('favourites parseAndValidate', () => {
  it.each([
    ['null', null],
    ['empty string', ''],
    ['invalid JSON', 'abc123'],
    ['truncated JSON', '[{"name":'],
    ['an object, not an array', raw({ name: 'Karachi' })],
    ['a number', '42'],
    ['the string "null"', 'null'],
  ])('ignores %s', (_label, input) => {
    expect(parseAndValidate(input)).toEqual([])
  })

  it('loads a valid list and builds the id from 2-decimal coordinates', () => {
    expect(parseAndValidate(raw([karachi]))).toEqual([
      { ...karachi, id: '24.86,67.01' },
    ])
  })

  it('drops items with wrong types or missing fields, keeps the valid ones', () => {
    const list = [
      karachi,
      { ...karachi, name: 123 },
      { ...karachi, name: '   ' },
      { ...karachi, country: undefined },
      { ...karachi, lat: '24.86' },
      { ...karachi, lon: null },
      null,
      'Karachi',
      { name: 'Lahore', country: 'Pakistan', lat: 31.55, lon: 74.34 },
    ]
    const result = parseAndValidate(raw(list))
    expect(result.map((f) => f.name)).toEqual(['Karachi', 'Lahore'])
  })

  it('defaults countryCode to an empty string when missing or not a string', () => {
    const result = parseAndValidate(
      raw([{ ...karachi, countryCode: 5 }]),
    )
    expect(result[0].countryCode).toBe('')
  })

  it('removes duplicates (same coordinates to 2 decimals)', () => {
    const result = parseAndValidate(
      raw([karachi, { ...karachi, lat: 24.861, lon: 67.014 }]),
    )
    expect(result).toHaveLength(1)
  })

  it(`caps the list at ${MAX_FAVOURITES}`, () => {
    const many = Array.from({ length: 9 }, (_, i) => ({
      name: `City ${i}`,
      country: 'X',
      lat: i,
      lon: i,
    }))
    expect(parseAndValidate(raw(many))).toHaveLength(MAX_FAVOURITES)
  })

  it('trims names', () => {
    const [fav] = parseAndValidate(raw([{ ...karachi, name: '  Karachi  ' }]))
    expect(fav.name).toBe('Karachi')
  })
})
