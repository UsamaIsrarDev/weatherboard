import { afterEach, describe, expect, it, vi } from 'vitest'
import { safeStorage } from './safeStorage'

afterEach(() => {
  vi.unstubAllGlobals()
})

function fakeStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  }
}

describe('safeStorage', () => {
  it('reads and writes through a working localStorage', () => {
    vi.stubGlobal('window', { localStorage: fakeStorage() })
    expect(safeStorage.isAvailable()).toBe(true)
    expect(safeStorage.set('k', 'v')).toBe(true)
    expect(safeStorage.get('k')).toBe('v')
    expect(safeStorage.get('missing')).toBeNull()
  })

  it('does not throw when merely ACCESSING localStorage throws (blocked cookies)', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new DOMException('Access denied', 'SecurityError')
      },
    })
    expect(safeStorage.isAvailable()).toBe(false)
    expect(safeStorage.get('k')).toBeNull()
    expect(safeStorage.set('k', 'v')).toBe(false)
  })

  it('returns false when setItem throws (quota exceeded)', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => null,
        removeItem: () => {},
        setItem: () => {
          throw new DOMException('Quota exceeded', 'QuotaExceededError')
        },
      },
    })
    expect(safeStorage.set('k', 'v')).toBe(false)
    expect(safeStorage.isAvailable()).toBe(false)
    expect(safeStorage.get('k')).toBeNull()
  })

  it('works without a window at all (SSR / tests)', () => {
    vi.stubGlobal('window', undefined)
    expect(safeStorage.isAvailable()).toBe(false)
    expect(safeStorage.get('k')).toBeNull()
    expect(safeStorage.set('k', 'v')).toBe(false)
  })
})
