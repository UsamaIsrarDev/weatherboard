import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { safeFetch } from './safeFetch'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

/** fetch that never answers but rejects with AbortError when its signal aborts. */
function hangingFetch() {
  return vi.fn(
    (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        const abort = () => reject(new DOMException('Aborted', 'AbortError'))
        // Like the real fetch: an already-aborted signal rejects immediately
        if (init?.signal?.aborted) return abort()
        init?.signal?.addEventListener('abort', abort)
      }),
  )
}

beforeEach(() => {
  vi.stubGlobal('navigator', { onLine: true })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('safeFetch', () => {
  it('returns parsed data on success', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json({ ok: true })))
    const result = await safeFetch<{ ok: boolean }>('https://x.test', {}, 'X')
    expect(result).toEqual({ data: { ok: true } })
  })

  it.each([
    [401, 'invalid_key'],
    [403, 'invalid_key'],
    [429, 'rate_limited'],
    [500, 'server'],
    [503, 'server'],
    [404, 'unknown'],
  ])('maps HTTP %i to %s', async (status, kind) => {
    vi.stubGlobal('fetch', vi.fn(async () => json({}, status)))
    const result = await safeFetch('https://x.test', {}, 'X')
    expect(result.error?.kind).toBe(kind)
    expect(result.data).toBeUndefined()
  })

  it('every error has a message and a retry hint (except aborted)', async () => {
    for (const status of [401, 429, 500]) {
      vi.stubGlobal('fetch', vi.fn(async () => json({}, status)))
      const { error } = await safeFetch('https://x.test', {}, 'Svc')
      expect(error?.message).toBeTruthy()
      expect(error?.retryHint).toBeTruthy()
      expect(error?.message).toContain('Svc')
    }
  })

  it('reports bad_response when a 2xx body is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>')))
    const result = await safeFetch('https://x.test', {}, 'X')
    expect(result.error?.kind).toBe('bad_response')
  })

  it('reports network when fetch rejects while online', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )
    const result = await safeFetch('https://x.test', {}, 'X')
    expect(result.error?.kind).toBe('network')
  })

  it('reports offline when fetch rejects and the browser is offline', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )
    const result = await safeFetch('https://x.test', {}, 'X')
    expect(result.error?.kind).toBe('offline')
  })

  it('reports aborted (not network) when the caller cancels', async () => {
    vi.stubGlobal('fetch', hangingFetch())
    const controller = new AbortController()
    const pending = safeFetch(
      'https://x.test',
      { signal: controller.signal },
      'X',
    )
    controller.abort()
    const result = await pending
    expect(result.error?.kind).toBe('aborted')
  })

  it('reports aborted immediately if the signal is already aborted', async () => {
    vi.stubGlobal('fetch', hangingFetch())
    const controller = new AbortController()
    controller.abort()
    const result = await safeFetch(
      'https://x.test',
      { signal: controller.signal },
      'X',
    )
    expect(result.error?.kind).toBe('aborted')
  })

  it('reports timeout when the server does not answer in time', async () => {
    vi.stubGlobal('fetch', hangingFetch())
    const result = await safeFetch('https://x.test', {}, 'Slow API', 20)
    expect(result.error?.kind).toBe('timeout')
    expect(result.error?.message).toContain('Slow API')
  })
})
