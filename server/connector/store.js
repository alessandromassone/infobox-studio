import { createHash, randomBytes } from 'node:crypto'
import { serverDatabase } from '../supabase.js'

const hash = (token) => createHash('sha256').update(token).digest('hex')

export const connectorStore = {
  async create(draft) {
    const token = randomBytes(32).toString('base64url')
    const { data: expiresAt, error } = await serverDatabase().rpc('create_connector_draft', {
      draft_hash: hash(token), draft_payload: draft,
    })
    if (error || !expiresAt) throw new Error('Could not store connector draft.')
    return { token, expiresAt }
  },
  async find(token) {
    const { data, error } = await serverDatabase().from('connector_drafts').select('id,draft')
      .eq('token_hash', hash(token)).gt('expires_at', new Date().toISOString()).maybeSingle()
    if (error) throw new Error('Could not read connector draft.')
    return data && { id: data.id, ...data.draft }
  },
}
