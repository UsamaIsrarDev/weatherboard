/**
 * GET /api/cities?namePrefix=kar&limit=5
 *
 * Proxies GeoDB Cities (RapidAPI). The key lives in the server-only env var
 * RAPIDAPI_KEY. Only the parameters the app needs can be set by the browser;
 * sort and types are fixed here.
 */
import { badRequest, forward, missingKey } from './_shared.ts'

const RAPIDAPI_HOST = 'wft-geo-db.p.rapidapi.com'

export async function GET(request: Request): Promise<Response> {
  const key = process.env.RAPIDAPI_KEY
  if (!key) return missingKey('RAPIDAPI_KEY')

  const { searchParams } = new URL(request.url)

  const namePrefix = (searchParams.get('namePrefix') ?? '').trim()
  if (namePrefix.length < 2 || namePrefix.length > 60) {
    return badRequest('namePrefix must be 2 to 60 characters.')
  }

  const limitRaw = searchParams.get('limit')
  const limit = limitRaw === null ? 5 : Number(limitRaw)
  if (!Number.isInteger(limit) || limit < 1 || limit > 10) {
    return badRequest('limit must be a whole number from 1 to 10.')
  }

  const params = new URLSearchParams({
    namePrefix,
    limit: String(limit),
    sort: '-population',
    types: 'CITY',
  })

  // 1 h edge cache also helps the GeoDB free plan (1 req/s, 1,000/day).
  return forward(
    `https://${RAPIDAPI_HOST}/v1/geo/cities?${params}`,
    {
      headers: {
        'x-rapidapi-key': key,
        'x-rapidapi-host': RAPIDAPI_HOST,
      },
    },
    'public, s-maxage=3600, stale-while-revalidate=86400',
  )
}