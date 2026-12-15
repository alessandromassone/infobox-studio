import { randomBytes, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { connectorHandlers } from '../server/connector/http.js'

async function startConnector(t) {
  const drafts = new Map()
  const store = {
    async create(draft) {
      const token = randomBytes(32).toString('base64url')
      const expiresAt = new Date(Date.now() + 86400000).toISOString()
      drafts.set(token, { id: randomUUID(), ...draft, expiresAt })
      return { token, expiresAt }
    },
    async find(token) {
      const draft = drafts.get(token)
      if (!draft || Date.parse(draft.expiresAt) <= Date.now()) return null
      return { id: draft.id, kind: draft.kind, document: draft.document }
    },
  }
  let handlers
  const http = createServer((req, res) => {
    void (req.url === '/mcp' ? handlers.mcp : handlers.draft)(req, res)
  })
  await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve) => http.close(resolve)))
  const origin = `http://127.0.0.1:${http.address().port}`
  handlers = connectorHandlers({ store, origin })
  const client = new Client({ name: 'infobox-test', version: '1.0.0' })
  await client.connect(new StreamableHTTPClientTransport(new URL('/mcp', origin)))
  t.after(() => client.close())

  return {
    client, origin, drafts,
    create: (document) => client.callTool({ name: 'create_infobox_draft', arguments: { document } }),
    open: (token) => fetch(new URL('/api/connector-draft', origin), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
    }),
  }
}

test('official MCP client creates a separate battle draft and returns a working private link', async (t) => {
  const { client, origin, drafts, create, open } = await startConnector(t)
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(({ name }) => name), ['get_infobox_schema', 'create_infobox_draft'])
  const schema = await client.callTool({ name: 'get_infobox_schema', arguments: { kind: 'battle' } })
  assert.equal(schema.structuredContent.version, 1)
  assert.equal(schema.structuredContent.schema.properties.kind.const, 'battle')
  assert.match(schema.structuredContent.instructions, /Omit unknown information/)

  const result = await create({
    kind: 'battle', title: 'Battle of Test Bay', details: { date: ['17 April 1923'] },
    sides: [
      { belligerents: ['[[North Harbour]]'], combatSupport: [{ text: 'Patrol boats', flag: '/presets/uk.svg' }] },
      { nonCombatSupport: ['Medical supplies'], units: ['Coast Guard'] },
      { commanders: [{ text: 'Commander A', status: 'pow' }] },
    ],
    lossesSummary: ['Three ships'],
    map: { src: '/presets/okinawa.jpg', marker: { x: 25, y: 80 } },
  })
  assert.equal(result.isError, undefined)
  const url = new URL(result.structuredContent.url)
  assert.equal(url.origin, origin)
  assert.equal(url.pathname, '/import')
  assert.equal(url.search, '')
  assert.match(result.content[0].text, /Open editable draft/)
  const token = url.hash.slice(1)
  const response = await open(token)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const { kind, id, document } = await response.json()
  assert.equal(kind, 'battle')
  assert.ok(id)
  assert.equal(document.title, 'Battle of Test Bay')
  assert.equal(document.third, true)
  assert.equal(document.units, true)
  assert.equal(document.lossesLayout, 'single')
  assert.equal(document.lossesSummary[0].text, 'Three ships')
  assert.equal(document.sides[0].belligerents[0].text, '[[North Harbour]]')
  assert.equal(document.sides[0].combatSupport[0].flag, '/presets/uk.svg')
  assert.equal(document.sides[1].nonCombatSupport[0].text, 'Medical supplies')
  assert.equal(document.sides[2].commanders[0].status, 'pow')
  assert.deepEqual([document.map.marker, document.map.x, document.map.y], [true, 25, 80])
  assert.equal(document.headings.losses, 'Casualties and losses')
  assert.deepEqual(document.details.place, [])
  assert.equal((await open(randomBytes(32).toString('base64url'))).status, 404)
  assert.equal((await open('bad-token')).status, 400)
  drafts.get(token).expiresAt = '2000-01-01T00:00:00Z'
  assert.equal((await open(token)).status, 404)
})

test('biographies and election tables use editor values with empty fields preserved', async (t) => {
  const { client, create, open } = await startConnector(t)
  for (const kind of ['biography', 'election']) {
    const response = await client.callTool({ name: 'get_infobox_schema', arguments: { kind } })
    assert.equal(response.structuredContent.schema.properties.kind.const, kind)
  }
  async function draft(document) {
    const result = await create(document)
    const token = new URL(result.structuredContent.url).hash.slice(1)
    return (await (await open(token)).json()).document
  }
  const biography = await draft({
    kind: 'biography', title: 'Kim Example',
    fields: [
      { type: 'text', label: 'Occupation', value: 'Harbour engineer' },
      { type: 'tree', label: 'Projects', value: [{ text: 'Breakwater', level: 2 }] },
      { type: 'image', value: { src: '/presets/ada.jpg', caption: 'Portrait' } },
    ],
  })
  assert.equal(biography.blocks[0].value, 'Harbour engineer')
  assert.equal(biography.blocks[1].value[0].level, 2)
  assert.ok(biography.blocks[1].value[0].id)
  assert.equal(biography.blocks[2].value.showCaption, true)

  const election = await draft({
    kind: 'election', title: 'Harbour council election',
    comparison: { columns: 2, rows: [
      { type: 'text', label: 'Votes', cells: ['38,450', null] },
      { type: 'full', value: 'Results from the official count' },
    ] },
  })
  const [results] = election.blocks
  assert.equal(results.kind, 'election')
  assert.deepEqual(results.columns.map(({ id }) => results.rows[0].cells[id]), ['38,450', ''])
  assert.equal(results.rows[1].mode, 'wide')
  assert.equal(results.rows[1].wideValue, 'Results from the official count')
})

test('rejects invalid input and unrelated origins before creating any draft', async (t) => {
  const { origin, drafts, create } = await startConnector(t)
  for (const invalid of [
    { kind: 'battle', title: '  ' },
    { kind: 'battle', title: 'Bad image', image: 'javascript:alert(1)' },
    { kind: 'battle', title: 'Bad image', image: 'https://user:pass@example.org/image.jpg' },
    { kind: 'battle', title: 'Unknown field', unknown: 'discard me' },
    { kind: 'election', title: 'Wrong count', comparison: { columns: 2, rows: [{ type: 'text', cells: ['One'] }] } },
  ]) assert.equal((await create(invalid)).isError, true)
  assert.equal(drafts.size, 0)
  const endpoint = new URL('/mcp', origin)
  const invalidOrigin = await fetch(endpoint, { headers: { Origin: 'https://unrelated.example' } })
  assert.equal(invalidOrigin.status, 403)
  const unsupportedMethod = await fetch(endpoint)
  assert.equal(unsupportedMethod.status, 405)
  for (const [body, status] of [['{', 400], [' '.repeat(128 * 1024 + 1), 413]]) {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
    assert.equal(response.status, status)
  }
})
