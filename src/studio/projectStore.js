import { clearJournal, journalDraft, listFullDraftBackups, readJournal, readLocal, recoverDraft } from './draftJournal.js'
import { defaultDraftKeys, projectKinds } from './projectRoutes.js'

const databaseName = 'infobox-studio'
const editorSession = crypto.randomUUID()
const legacyKey = (key) => `infobox-studio:draft:v1:${key}`

let connection
const pendingDrafts = new Map()

function warnBeforeLeaving(event) {
  if ([...pendingDrafts.values()].every(({ shared }) => shared)) return
  event.preventDefault()
  event.returnValue = true
}

export function markSharedDraftSaved(record) {
  const pending = pendingDrafts.get(record.key)
  if (pending?.record.revision === record.revision) pending.shared = true
}

export function acknowledgeSharedDraft(record, version) {
  markSharedDraftSaved(record)
  return transaction('drafts', 'readwrite', (store) => {
    const request = store.get(record.key)
    request.onsuccess = () => {
      const current = request.result
      if (current?.sharing?.id === record.sharing.id && (current.sharing.version ?? 0) < version) {
        store.put({ ...current, sharing: { ...current.sharing, version, savedRevision: record.revision } })
      }
    }
  })
}

function keepPending(record, project) {
  const previous = pendingDrafts.get(record.key)
  if (previous && !newer(record, previous.record)) return
  if (!pendingDrafts.size) globalThis.window?.addEventListener('beforeunload', warnBeforeLeaving)
  pendingDrafts.set(record.key, { record, project })
}

function releasePending(record) {
  if (pendingDrafts.get(record.key)?.record.revision !== record.revision) return
  pendingDrafts.delete(record.key)
  if (!pendingDrafts.size) globalThis.window?.removeEventListener('beforeunload', warnBeforeLeaving)
}

export function listRecoverableDrafts() {
  const records = new Map()
  for (const record of [...listFullDraftBackups(), ...[...pendingDrafts.values()].map(({ record }) => record)]) {
    if (typeof record.key === 'string' && Object.hasOwn(projectKinds, record.kind) && newer(record, records.get(record.key))) {
      records.set(record.key, record)
    }
  }
  return [...records.values()]
}

export function storageErrorDetail(error) {
  if (!error) return ''
  return error.name && error.name !== 'Error' ? `${error.name}: ${error.message}` : error.message
}

function openDatabase() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('drafts', { keyPath: 'key' })
        request.result.createObjectStore('projects', { keyPath: 'id' })
      }
      request.onsuccess = () => {
        const database = request.result
        database.onclose = () => { connection = undefined }
        database.onversionchange = () => {
          database.close()
          connection = undefined
        }
        resolve(database)
      }
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('Local storage is blocked by another tab.'))
    }).catch((error) => {
      connection = undefined
      throw error
    })
  }
  return connection
}

function startTransaction(database, stores, mode) {
  if (mode === 'readwrite') {
    try {
      return database.transaction(stores, mode, { durability: 'strict' })
    } catch (error) {
      if (error.name !== 'TypeError' && error.name !== 'NotSupportedError') throw error
    }
  }
  return database.transaction(stores, mode)
}

async function transaction(storeName, mode, action, extraStores = []) {
  const database = await openDatabase()
  return new Promise((resolve, reject) => {
    const stores = [storeName, ...extraStores]
    const transaction = startTransaction(database, stores, mode)
    let result
    transaction.oncomplete = () => resolve(result)
    transaction.onabort = () => reject(transaction.error || new Error('The local save was interrupted.'))
    action(transaction.objectStore(storeName), (value) => { result = value }, transaction)
  })
}

function read(storeName, key) {
  return transaction(storeName, 'readonly', (store, done) => {
    const request = key ? store.get(key) : store.getAll()
    request.onsuccess = () => done(request.result)
  })
}

export function makeDraft(key, value, baseRevision, previous, dirty = true, kind = previous?.kind) {
  return {
    key, kind, value, baseRevision, dirty, revision: crypto.randomUUID(), editorSession,
    parentRevision: previous?.revision ?? null,
    edited: Math.max(Date.now(), (previous?.edited || 0) + 1),
    ...(previous?.sharing ? { sharing: previous.sharing } : {}),
    ...(previous?.sourceSharedId ? { sourceSharedId: previous.sourceSharedId } : {}),
  }
}

function newer(candidate, saved) {
  return !saved || candidate.edited > saved.edited ||
    (candidate.edited === saved.edited && candidate.revision > saved.revision)
}

function writeDraft(record) {
  return transaction('drafts', 'readwrite', (store, done, transaction) => {
    const request = store.get(record.key)
    request.onsuccess = () => {
      const current = request.result
      const replace = newer(record, current)
      if (replace) {
        const acknowledged = current?.sharing?.id && current.sharing.id === record.sharing?.id &&
          current.sharing.version > record.sharing.version
        store.put(acknowledged ? { ...record, sharing: current.sharing } : record)
      }
      const competing = record.dirty && current?.dirty && record.editorSession && current.editorSession
        && record.editorSession !== current.editorSession && record.revision !== current.revision
        && record.parentRevision !== current.revision && current.parentRevision !== record.revision
      if (!competing) return

      const displaced = replace ? current : record
      const kind = displaced.kind ?? record.kind
      if (!kind || !projectKinds[kind]) return
      const projects = transaction.objectStore('projects')
      const existing = projects.get(displaced.revision)
      existing.onsuccess = () => {
        if (!existing.result) {
          const label = String(displaced.value?.title ?? '').trim() || projectKinds[kind]
          projects.add({
            id: displaced.revision, kind, title: `Recovered draft · ${label}`, document: displaced.value,
            edited: displaced.edited, revision: crypto.randomUUID(), dirty: true, remoteVersion: null,
            created_at: new Date(displaced.edited).toISOString(),
          })
        }
        done(true)
      }
    }
  }, ['projects'])
}

export async function loadDraft(key, projectId, kind, initialValue) {
  const journal = readJournal(key)
  const legacy = projectId || !initialValue ? null : readLocal(legacyKey(key))
  let record
  let project
  try {
    [record, project] = await Promise.all([read('drafts', key), projectId && read('projects', projectId)])
  } catch (error) {
    const pending = pendingDrafts.get(key)
    const backup = pending?.record || recoverDraft(journal)
    if (backup?.key === key && backup.kind === kind) {
      keepPending(backup, pending?.project)
      return { record: backup, project: pending?.project, storageError: error }
    }
    if (projectId || !initialValue) throw error
    return { record: makeDraft(key, legacy ?? initialValue(), null, undefined, true, kind), storageError: error }
  }
  const pending = pendingDrafts.get(key)
  if ((project && project.kind !== kind) || (projectId && !project && !pending && journal?.kind !== kind)) {
    throw new Error('This project is unavailable in the local library.')
  }
  const seed = project ? {
    key, kind, value: project.document, baseRevision: project.revision, revision: project.revision,
    edited: project.edited, dirty: false,
  } : null
  const recovery = recoverDraft(journal, record) || recoverDraft(journal, seed)
  const recovered = recovery?.key === key && newer(recovery, record)
  if (recovered) record = recovery
  if (project && record) {
    const includedInProject = project.savedFrom && record.baseRevision === project.savedFrom.baseRevision &&
      !newer(record, project.savedFrom)
    if (includedInProject || (!record.dirty && record.baseRevision !== project.revision)) record = null
  }
  if (pending && newer(pending.record, record) && newer(pending.record, seed)) {
    record = pending.record
  }
  if (record && (recovered || record === pending?.record)) {
    try {
      await writeDraft(record)
      clearJournal(record)
      releasePending(record)
    } catch (error) {
      keepPending(record, project)
      return { record, project, storageError: error }
    }
  }
  if (!record && legacy) {
    record = makeDraft(key, legacy, null, undefined, true, kind)
    try {
      await writeDraft(record)
    } catch (error) {
      keepPending(record)
      return { record, storageError: error }
    }
    try {
      localStorage.removeItem(legacyKey(key))
    } catch {
      // The legacy draft can still be kept if storage access changes.
    }
  }
  if (!initialValue && record?.kind !== kind) {
    throw new Error('This draft is unavailable on this device. Reopen the original connector link to import it.')
  }
  return { record: record || seed || makeDraft(key, initialValue(), null, undefined, false, kind), project }
}

export function stageConnectorDraft({ id, kind, document }) {
  const key = `connector:${id}`
  return transaction('drafts', 'readwrite', (store) => {
    const request = store.getKey(key)
    request.onsuccess = () => {
      if (!request.result) store.add(makeDraft(key, document, null, undefined, false, kind))
    }
  })
}

export function persistDraft(record, previous, project) {
  keepPending(record, project)
  journalDraft(record, previous)
  return writeDraft(record).then((recovered) => {
    clearJournal(record)
    releasePending(record)
    return recovered
  })
}

export async function listLocalEntries() {
  const [storedDrafts, storedProjects] = await Promise.allSettled([read('drafts'), read('projects')])
  const drafts = new Map((storedDrafts.value ?? []).map((draft) => [draft.key, draft]))
  for (const draft of listRecoverableDrafts()) {
    if (newer(draft, drafts.get(draft.key))) drafts.set(draft.key, draft)
  }
  for (const [kind, key] of Object.entries(defaultDraftKeys)) {
    const value = !drafts.has(key) && readLocal(legacyKey(key))
    if (value) drafts.set(key, { key, kind, value, edited: 0 })
  }
  for (const project of storedProjects.value ?? []) {
    const key = `project:${project.id}`
    const draft = drafts.get(key)
    if (!draft || (!draft.dirty && draft.baseRevision !== project.revision)) {
      drafts.set(key, { key, kind: project.kind, value: project.document, title: project.title, edited: project.edited })
    }
  }
  return [...drafts.values()].filter((draft) => Object.hasOwn(projectKinds, draft.kind)).map(({
    key, kind, value, edited, title, sharing, sourceSharedId,
  }) => ({ key, kind, title: value.title?.trim() || title, edited, sharedId: sharing?.id || sourceSharedId, ownsShared: Boolean(sharing) }))
}

export function restoreLegacyProject(remote) {
  return transaction('projects', 'readwrite', (store) => {
    const request = store.get(remote.id)
    request.onsuccess = () => {
      const current = request.result
      if (current) return
      store.add({
        id: remote.id, kind: remote.kind, title: remote.title, document: remote.document,
        edited: Date.parse(remote.updated_at), created_at: remote.created_at,
        remoteVersion: remote.updated_at, revision: crypto.randomUUID(), dirty: false,
      })
    }
  })
}
