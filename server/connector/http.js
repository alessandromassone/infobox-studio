import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { z } from 'zod'
import { connectorDocument, draftToken, kindSchema, schemas, schemaVersion } from './schema.js'
import { toEditorDraft } from './model.js'
import { connectorStore } from './store.js'

const productionOrigin = 'https://infobox-studio.vercel.app'
const instructions = 'Use the connected document tool to read the requested source. Use only facts and asset URLs present in the source or supplied by the user. Omit unknown information and keep the original spelling, dates and figures. Use [[term]] to show simulated links. Return the draft URL to the user exactly as provided, including its fragment.'
const maxMcpBody = 128 * 1024

function createServer(store, origin) {
  const server = new McpServer({ name: 'infobox-studio', title: 'Infobox Studio', version: '1.0.0' }, { instructions })

  server.registerTool('get_infobox_schema', {
    title: 'Get an infobox schema',
    description: 'Get the fields and value formats for a biography, election or battle infobox before creating a draft.',
    inputSchema: z.strictObject({ kind: kindSchema }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, ({ kind }) => {
    const data = { version: schemaVersion, kind, instructions, schema: z.toJSONSchema(schemas[kind]) }
    return {
      content: [{ type: 'text', text: JSON.stringify(data) }],
      structuredContent: data,
    }
  })

  server.registerTool('create_infobox_draft', {
    title: 'Create an editable infobox draft',
    description: 'Create a temporary Infobox Studio draft from facts in the user’s source. Returns the editor link, valid for 24 hours. Open it to edit, save a project or export a PDF. Send structured fields instead of the full source document.',
    inputSchema: z.strictObject({ document: connectorDocument }),
    outputSchema: z.strictObject({ url: z.url(), expiresAt: z.iso.datetime({ offset: true }), kind: kindSchema, title: z.string() }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, async ({ document }) => {
    try {
      const draft = toEditorDraft(document)
      const { token, expiresAt } = await store.create(draft)
      const url = new URL('/import', origin)
      url.hash = token
      const data = { url: url.href, expiresAt, kind: document.kind, title: document.title }
      return {
        content: [{ type: 'text', text: `[Open editable draft](${data.url})\nLink expires at ${expiresAt}.` }],
        structuredContent: data,
      }
    } catch {
      return { isError: true, content: [{ type: 'text', text: 'Could not create the draft. Try again shortly.' }] }
    }
  })
  return server
}

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

async function parseBody(req, maxBytes) {
  if (Number(req.headers['content-length']) > maxBytes) return { status: 413, message: 'Request is too large.' }
  try {
    let source
    if (req.body !== undefined) {
      source = typeof req.body === 'string' || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body)
      if (Buffer.byteLength(source) > maxBytes) return { status: 413, message: 'Request is too large.' }
    } else {
      let size = 0
      const chunks = []
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        size += chunk.length
        if (size > maxBytes) {
          req.resume()
          return { status: 413, message: 'Request is too large.' }
        }
        chunks.push(chunk)
      }
      source = Buffer.concat(chunks)
    }
    return { body: JSON.parse(source) }
  } catch {
    return { status: 400, message: 'Invalid JSON request.' }
  }
}

function rpcError(res, status, message) {
  const code = status === 400 ? -32700 : -32000
  return json(res, status, { jsonrpc: '2.0', error: { code, message }, id: null })
}

function prepare(req, res, origin, reply) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if ((req.headers.origin && req.headers.origin !== origin) || req.headers['sec-fetch-site'] === 'cross-site') {
    reply(403, 'Invalid request origin.')
    return false
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    reply(405, 'Use POST for this endpoint.')
    return false
  }
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    reply(415, 'Use application/json.')
    return false
  }
  return true
}

export function connectorHandlers({ store = connectorStore, origin = process.env.INFOBOX_ORIGIN || productionOrigin } = {}) {
  const trustedOrigin = new URL(origin).origin
  return {
    async mcp(req, res) {
      const reply = (status, message) => rpcError(res, status, message)
      if (!prepare(req, res, trustedOrigin, reply)) return
      const parsed = await parseBody(req, maxMcpBody)
      if (parsed.status) return reply(parsed.status, parsed.message)
      const server = createServer(store, trustedOrigin)
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
      res.once('close', () => { void server.close() })
      try {
        await server.connect(transport)
        await transport.handleRequest(req, res, parsed.body)
      } catch {
        if (!res.headersSent) reply(500, 'Connector unavailable.')
        else res.end()
      }
    },

    async draft(req, res) {
      const reply = (status, message) => json(res, status, { message })
      if (!prepare(req, res, trustedOrigin, reply)) return
      const parsed = await parseBody(req, 256)
      if (parsed.status) return reply(parsed.status, parsed.message)
      const token = parsed.body?.token
      if (typeof token !== 'string' || !draftToken.test(token)) return reply(400, 'Invalid draft link.')
      try {
        const draft = await store.find(token)
        if (!draft) return reply(404, 'This draft link is invalid or has expired.')
        return json(res, 200, draft)
      } catch {
        return reply(503, 'Could not open this draft. Try again shortly.')
      }
    },
  }
}
