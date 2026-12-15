import { restoreLegacyProject } from './projectStore.js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
let restoration

export function restoreLegacyProjects() {
  if (!url || !key) return Promise.resolve(false)
  const authStorageKey = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`
  try {
    if (!localStorage.getItem(authStorageKey)) return Promise.resolve(false)
  } catch {
    return Promise.resolve(false)
  }
  restoration ??= (async () => {
    const { createClient } = await import('@supabase/supabase-js')
    const client = createClient(url, key, {
      auth: { autoRefreshToken: false, detectSessionInUrl: false },
    })
    const { data: { session } } = await client.auth.getSession()
    if (!session) return false
    const pageSize = 100
    let restored = false
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await client.from('projects')
        .select('id,kind,title,document,created_at,updated_at').order('id').range(offset, offset + pageSize - 1)
      if (error) throw error
      await Promise.all(data.map(restoreLegacyProject))
      restored ||= data.length > 0
      if (data.length < pageSize) return restored
    }
  })().catch(() => {
    restoration = undefined
    return false
  })
  return restoration
}
