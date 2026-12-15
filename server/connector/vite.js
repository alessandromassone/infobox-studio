import { connectorHandlers } from './http.js'

function middleware(req, res, next) {
  const path = req.url?.split('?')[0]
  if (path !== '/mcp' && path !== '/api/connector-draft') return next()
  const host = req.headers.host
  if (!/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host ?? '')) {
    res.writeHead(403)
    res.end()
    return
  }
  const handlers = connectorHandlers({ origin: `http://${host}` })
  return (path === '/mcp' ? handlers.mcp : handlers.draft)(req, res).catch(next)
}

export default function connectorMiddleware() {
  const register = (server) => { server.middlewares.use(middleware) }
  return { name: 'infobox-connector', configureServer: register, configurePreviewServer: register }
}
