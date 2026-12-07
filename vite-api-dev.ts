/**
 * Runs the Vercel functions in /api inside the Vite dev server and the Vite
 * preview server, so `npm run dev` and `npm run preview` work without the
 * Vercel CLI. It loads the very same api/*.ts files that Vercel runs in
 * production, so there is no second copy of the proxy logic.
 *
 * Server-only keys (OWM_API_KEY, RAPIDAPI_KEY) are read from .env / .env.local.
 * They are copied into process.env only, never into the client bundle,
 * because they have no VITE_ prefix.
 */
import { existsSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import path from 'node:path'
import { createServer, loadEnv, type Plugin } from 'vite'

type LoadModule = (id: string) => Promise<Record<string, unknown>>
type Handler = (request: Request) => Response | Promise<Response>

const SERVER_ENV_KEYS = ['OWM_API_KEY', 'RAPIDAPI_KEY']
const ROUTE = /^\/api\/([a-z0-9-]+)$/ // no "_" prefix, no slashes: helpers stay private

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

function createApiMiddleware(root: string, load: LoadModule) {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (!url.pathname.startsWith('/api/')) return next()

    const name = ROUTE.exec(url.pathname)?.[1]
    if (!name || !existsSync(path.join(root, 'api', `${name}.ts`))) {
      return send(res, 404, { error: 'not_found' })
    }

    try {
      const mod = await load(`/api/${name}.ts`)
      const handler = mod[req.method ?? 'GET'] as Handler | undefined
      if (typeof handler !== 'function') {
        res.setHeader('allow', 'GET')
        return send(res, 405, { error: 'method_not_allowed' })
      }

      const response = await handler(new Request(url, { method: req.method }))
      res.statusCode = response.status
      response.headers.forEach((value, key) => res.setHeader(key, value))
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch (err) {
      console.error(`[api] ${name} crashed:`, err)
      send(res, 500, { error: 'internal_error' })
    }
  }
}

export function apiDevProxy(): Plugin {
  let root = process.cwd()

  return {
    name: 'weatherboard-api-dev-proxy',

    configResolved(config) {
      root = config.root
      if (config.command !== 'serve') return // not needed for `vite build`
      const env = loadEnv(config.mode, config.envDir || root, '')
      for (const key of SERVER_ENV_KEYS) {
        if (!process.env[key] && env[key]) process.env[key] = env[key]
      }
    },

    // npm run dev
    configureServer(server) {
      server.middlewares.use(
        createApiMiddleware(root, (id) => server.ssrLoadModule(id)),
      )
    },

    // npm run preview: the preview server cannot transform TypeScript itself,
    // so a small module-loader server does that part.
    async configurePreviewServer(server) {
      const loader = await createServer({
        root,
        configFile: false,
        appType: 'custom',
        logLevel: 'error',
        server: { middlewareMode: true },
        optimizeDeps: { noDiscovery: true, include: [] },
      })
      server.httpServer?.once('close', () => void loader.close())
      server.middlewares.use(
        createApiMiddleware(root, (id) => loader.ssrLoadModule(id)),
      )
    },
  }
}