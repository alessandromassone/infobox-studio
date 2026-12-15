import { createHash } from 'node:crypto'
import { isDraftDocument } from '../src/studio/draftBackup.js'
import { isConnectorDraftId, projectKinds } from '../src/studio/projectRoutes.js'
import { editorTokenPattern, sharedDraftMaxBytes, sharedDraftPageSize } from '../src/studio/sharedDraftRules.js'
import { json, parseBody } from './request.js'
import { serverDatabase } from './supabase.js'

const table = 'shared_infobox_drafts'
const fields = 'id,kind,title,updated_at'
const publicOrigin = 'https://infobox-studio.vercel.app'

async function readShared(req, res, origin) {
  const params = new URL(req.url, origin).searchParams
  const id = params.get('id')
  if (id !== null) {
    if (!isConnectorDraftId(id)) return json(res, 400, { message: 'Invalid draft address.' })
    const { data, error } = await serverDatabase().from(table).select(fields + ',document').eq('id', id).maybeSingle()
    if (error) throw error
    if (!data) return json(res, 404, { message: 'This shared draft could not be found.' })
    return json(res, 200, data)
  }

  const page = Number(params.get('page') ?? 0)
  if (!Number.isInteger(page) || page < 0 || page > 10000) return json(res, 400, { message: 'Invalid page.' })
  const start = page * sharedDraftPageSize
  const { data, error } = await serverDatabase().from(table).select(fields)
    .order('updated_at', { ascending: false }).order('id').range(start, start + sharedDraftPageSize)
  if (error) throw error
  return json(res, 200, { drafts: data.slice(0, sharedDraftPageSize), hasMore: data.length > sharedDraftPageSize })
}

async function writeShared(req, res, origin) {
  if ((req.headers.origin && req.headers.origin !== origin) || req.headers['sec-fetch-site'] === 'cross-site') {
    return json(res, 403, { message: 'Invalid request origin.' })
  }
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return json(res, 415, { message: 'Use application/json.' })
  }
  const parsed = await parseBody(req, sharedDraftMaxBytes)
  if (parsed.status) return json(res, parsed.status, { message: parsed.message })
  const { id, editorToken, revision, kind, document, title } = parsed.body ?? {}
  if (!isConnectorDraftId(id) || typeof editorToken !== 'string' || !editorTokenPattern.test(editorToken) ||
    !Number.isInteger(revision) || revision < 1 || revision > 2147483647 || !isDraftDocument(kind, document)) {
    return json(res, 400, { message: 'Invalid shared draft.' })
  }
  const name = (typeof title === 'string' && title.trim()) || document.title.trim() || `Untitled ${projectKinds[kind].toLowerCase()}`
  const { data, error } = await serverDatabase().rpc('save_shared_infobox_draft', {
    draft_id: id,
    draft_editor_hash: createHash('sha256').update(editorToken).digest('hex'),
    draft_revision: revision,
    draft_kind: kind,
    draft_title: [...name].slice(0, 200).join(''),
    draft_document: document,
  })
  if (error?.code === 'P0001') return json(res, 507, { message: 'The shared library is full.' })
  if (error) throw error
  if (!data) return json(res, 409, { message: 'This editing copy is unavailable.' })
  return json(res, 200, { id })
}

export function sharedDraftHandler(origin = process.env.INFOBOX_ORIGIN || publicOrigin) {
  const trustedOrigin = new URL(origin).origin
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Robots-Tag', 'noindex, nofollow')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    try {
      if (req.method === 'GET') return await readShared(req, res, trustedOrigin)
      if (req.method === 'POST') return await writeShared(req, res, trustedOrigin)
      res.setHeader('Allow', 'GET, POST')
      return json(res, 405, { message: 'Use GET or POST for this endpoint.' })
    } catch {
      return json(res, 503, { message: 'The shared library is unavailable. Try again shortly.' })
    }
  }
}
