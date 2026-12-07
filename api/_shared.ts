/**
 * Shared helpers for the serverless proxy.
 * Files starting with "_" inside /api are NOT exposed as routes by Vercel.
 *
 * Rules every function follows:
 *  - API keys come from server-only env vars (never prefixed with VITE_).
 *  - Inputs are validated and the upstream URL is built here, so the proxy
 *    can never be used to call arbitrary URLs (no open proxy).
 *  - Upstream error bodies are never forwarded (they can echo URLs or keys).
 *    Status codes are mapped so the frontend's safeFetch keeps working:
 *    401/403 -> invalid key, 429 -> rate limited, 5xx -> server error.
 */

const UPSTREAM_TIMEOUT_MS = 6000; // the browser side times out at 8 s

export function json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      ...headers,
    },
  })
}

export function badRequest(message: string): Response {
  return json({ error: 'bad_request', message }, 400, {
    'cache-control': 'no-store',
  })
}

/** Missing server key = our misconfiguration, so report a 500 and log it. */
export function missingKey(name: string): Response {
  console.error(`[api] Missing environment variable ${name}`)
  return json({ error: 'server_misconfigured' }, 500, {
    'cache-control': 'no-store',
  })
}

/**
 * Call the upstream API and return a safe Response for the browser.
 * @param cacheControl only applied to successful (200) responses
 */
export async function forward(
  url: string,
  init: RequestInit,
  cacheControl: string,
): Promise<Response> {
  let upstream: Response
  try {
    upstream = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'TimeoutError'
    // Log only the error name, never the URL (it can contain the key).
    console.error('[api] upstream request failed:', (err as Error)?.name)
    return json(
      { error: timedOut ? 'upstream_timeout' : 'upstream_unreachable' },
      timedOut ? 504 : 502,
      { 'cache-control': 'no-store' },
    )
  }

  if (upstream.status === 401 || upstream.status === 403) {
    console.error('[api] upstream rejected our key, status', upstream.status)
    return json({ error: 'upstream_auth' }, upstream.status, {
      'cache-control': 'no-store',
    })
  }
  if (upstream.status === 429) {
    return json({ error: 'upstream_rate_limited' }, 429, {
      'cache-control': 'no-store',
    })
  }
  if (!upstream.ok) {
    console.error('[api] upstream error status', upstream.status)
    return json({ error: 'upstream_error' }, 502, {
      'cache-control': 'no-store',
    })
  }

  // Success: pass the JSON through untouched so the frontend mappers do not change.
  return new Response(await upstream.text(), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cacheControl,
    },
  })
}