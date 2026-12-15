import { acknowledgeSharedDraft } from './projectStore.js'
import { sharedDraftMaxBytes } from './sharedDraftRules.js'

const streams = new Map()
const listeners = new Set()
const idle = { phase: 'idle' }
const endpoint = '/api/shared-drafts'

export function subscribeToSharedDrafts(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const sharedDraftStatus = (key) => streams.get(key)?.status ?? idle

export function withSharedIdentity(record) {
  if (record.sharing) return record
  return {
    ...record,
    sharing: {
      id: crypto.randomUUID(),
      editorToken: (crypto.randomUUID() + crypto.randomUUID()).replaceAll('-', ''),
      version: 0,
    },
  }
}

function setStatus(stream, status) {
  stream.status = status
  listeners.forEach((listen) => listen())
}

function schedule(stream, delay = 700) {
  if (stream.timer || stream.writing || stream.status?.phase === 'conflict') return
  stream.timer = setTimeout(() => {
    stream.timer = null
    void save(stream)
  }, delay)
}

async function save(stream) {
  const snapshot = stream.retry ?? stream.pending
  if (!snapshot) return
  if (stream.retry) stream.retry = null
  else stream.pending = null
  stream.writing = true
  const { record, title } = snapshot
  const revision = stream.version + 1
  const { id, editorToken } = record.sharing
  let retryable = true
  let retryDelay
  try {
    const body = JSON.stringify({ id, editorToken, revision, kind: record.kind, document: record.value, title })
    const bytes = new Blob([body]).size
    if (bytes > sharedDraftMaxBytes) {
      retryable = false
      throw new Error('This project is too large to share. Download a backup to move it to another browser.')
    }
    const response = await fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
      keepalive: bytes <= 60 * 1024, signal: AbortSignal.timeout(10000),
    })
    if (response.status === 409) {
      setStatus(stream, { phase: 'conflict', id })
      return
    }
    if (!response.ok) {
      retryable = response.status === 429 || (response.status >= 500 && response.status !== 507)
      const problem = await response.json().catch(() => null)
      throw new Error(problem?.message || 'Shared autosave failed.')
    }
    stream.version = revision
    void acknowledgeSharedDraft(record, revision).catch(() => {
      // The confirmed copy remains available through the shared library.
    })
    if (!stream.pending) setStatus(stream, { phase: 'saved', id })
  } catch (error) {
    if (retryable && snapshot.retries < 2) {
      snapshot.retries += 1
      stream.retry = snapshot
      retryDelay = snapshot.retries * 2000
    } else {
      if (!stream.pending) stream.pending = snapshot
      setStatus(stream, { phase: stream.version && retryable ? 'retry' : 'error', message: error.message })
    }
  } finally {
    stream.writing = false
    if (retryDelay) schedule(stream, retryDelay)
    else if (stream.pending && stream.pending !== snapshot && stream.status?.phase !== 'retry') schedule(stream)
  }
}

function getStream(record) {
  let stream = streams.get(record.key)
  if (!stream) {
    stream = { version: record.sharing.version ?? 0 }
    streams.set(record.key, stream)
  }
  return stream
}

export function queueSharedDraft(record, title) {
  const stream = getStream(record)
  if (stream.status?.phase === 'conflict') return
  stream.pending = { record, title, retries: 0 }
  setStatus(stream, { phase: 'saving' })
  schedule(stream)
}

export function resumeSharedDraft(record, title) {
  if (!record.sharing || streams.has(record.key)) return
  if (record.sharing.savedRevision === record.revision) {
    setStatus(getStream(record), { phase: 'saved', id: record.sharing.id })
  } else {
    queueSharedDraft(record, title)
  }
}

globalThis.window?.addEventListener('online', () => {
  for (const stream of streams.values()) {
    if (stream.pending && stream.status?.phase !== 'conflict') {
      setStatus(stream, { phase: 'saving' })
      schedule(stream)
    }
  }
})

globalThis.document?.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return
  for (const stream of streams.values()) {
    if (!stream.timer || stream.writing) continue
    clearTimeout(stream.timer)
    stream.timer = null
    void save(stream)
  }
})
