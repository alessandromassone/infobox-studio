import { createHash, randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const hash = (token) => createHash('sha256').update(token).digest('hex')

function database() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Connector storage unavailable.')
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(6000) }),
    },
  })
}

export const connectorStore = {
  async create(draft) {
    const token = randomBytes(32).toString('base64url')
    const { data: expiresAt, error } = await database().rpc('create_connector_draft', {
      draft_hash: hash(token), draft_payload: draft,
    })
    if (error || !expiresAt) throw new Error('Could not store connector draft.')
    return { token, expiresAt }
  },
  async find(token) {
    const { data, error } = await database().from('connector_drafts').select('id,draft')
      .eq('token_hash', hash(token)).gt('expires_at', new Date().toISOString()).maybeSingle()
    if (error) throw new Error('Could not read connector draft.')
    return data && { id: data.id, ...data.draft }
  },
}
