import { acceptRemote, listProjects } from './projectStore.js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
export const cloudConfigured = Boolean(url && key)

let client
const fields = 'id,kind,title,document,created_at,updated_at'

function requireData({ data, error }) {
  if (error) throw error
  return data
}

function stableJson(value) {
  return JSON.stringify(value, (_key, item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return item
    return Object.fromEntries(Object.keys(item).sort().map((key) => [key, item[key]]))
  })
}

function sameProject(local, remote) {
  return remote && local.kind === remote.kind && local.title === remote.title &&
    stableJson(local.document) === stableJson(remote.document)
}

async function pushProject(table, local) {
  const values = { kind: local.kind, title: local.title, document: local.document }
  const query = local.remoteVersion
    ? table.update({ ...values, updated_at: new Date().toISOString() })
      .eq('id', local.id).eq('updated_at', local.remoteVersion)
    : table.insert({ id: local.id, ...values, created_at: local.created_at })
  return requireData(await query.select(fields).maybeSingle())
}

async function sync() {
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js')
    client = createClient(url, key)
  }
  const { session } = requireData(await client.auth.getSession())
  if (!session) requireData(await client.auth.signInAnonymously())

  const locals = await listProjects()
  const remotes = new Map()
  const pageSize = 100
  for (let offset = 0; ; offset += pageSize) {
    const page = requireData(await client.from('projects').select(fields).order('id').range(offset, offset + pageSize - 1))
    for (const project of page) remotes.set(project.id, project)
    if (page.length < pageSize) break
  }

  let conflicts = 0
  let failures = 0
  for (const local of locals) {
    const remote = remotes.get(local.id)
    remotes.delete(local.id)
    if (!local.dirty) {
      if (remote && local.remoteVersion !== remote.updated_at) await acceptRemote(local, remote, false)
      continue
    }
    if ((remote?.updated_at ?? null) !== local.remoteVersion) {
      if (sameProject(local, remote)) await acceptRemote(local, remote, true)
      else conflicts += 1
      continue
    }
    try {
      const pushed = await pushProject(client.from('projects'), local)
      if (pushed) await acceptRemote(local, pushed, true)
      else conflicts += 1
    } catch (error) {
      if (error.code === '23505') conflicts += 1
      else failures += 1
    }
  }
  for (const remote of remotes.values()) await acceptRemote(undefined, remote, false)
  return { conflicts, failures }
}

export function syncProjects() {
  // Avoid concurrent syncs and anonymous sign-ins from this browser's tabs.
  return navigator.locks ? navigator.locks.request('infobox-studio:cloud-sync', sync) : sync()
}
