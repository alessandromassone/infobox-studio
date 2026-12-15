import { connectorHandlers } from './http.js'
import { sharedDraftHandler } from '../sharedDrafts.js'

function middleware(req, res, next) {
  const path = req.url?.split('?')[0]
  if (!['/mcp', '/api/connector-draft', '/api/shared-drafts'].includes(path)) return next()
  const host = req.headers.host
  if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host ?? '')) {
    res.writeHead(403)
    res.end()
    return
  }
  const origin = `http://${host}`
  if (path === '/api/shared-drafts') return sharedDraftHandler(origin)(req, res).catch(next)
  const handlers = connectorHandlers({ origin })
  return (path === '/mcp' ? handlers.mcp : handlers.draft)(req, res).catch(next)
}

export default function connectorMiddleware() {
  const register = (server) => { server.middlewares.use(middleware) }
  return { name: 'infobox-connector', configureServer: register, configurePreviewServer: register }
}
