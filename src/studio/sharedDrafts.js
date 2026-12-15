import { markSharedDraftSaved } from './projectStore.js'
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

function setStatus(stream, status) {
  stream.status = status
  listeners.forEach((listen) => listen())
}

function schedule(stream, delay = 700) {
  if (stream.timer || stream.writing) return
  stream.timer = setTimeout(() => {
    stream.timer = null
    void save(stream)
  }, delay)
}

async function save(stream) {
  const snapshot = stream.pending
  if (!snapshot) return
  stream.pending = null
  stream.writing = true
  const { record, revision, title } = snapshot
  let retryable = true
  try {
    const body = JSON.stringify({
      id: stream.id, editorToken: stream.editorToken, revision, kind: record.kind, document: record.value, title,
    })
    const bytes = new Blob([body]).size
    if (bytes > sharedDraftMaxBytes) {
      retryable = false
      throw new Error('This draft is too large for shared storage. Download an editable backup.')
    }
    const response = await fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
      keepalive: bytes <= 60 * 1024, signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) {
      retryable = response.status === 429 || (response.status >= 500 && response.status !== 507)
      const problem = await response.json().catch(() => null)
      throw new Error(problem?.message || 'Shared autosave failed.')
    }
    markSharedDraftSaved(record)
    if (!stream.pending) setStatus(stream, { phase: 'saved', id: stream.id })
  } catch (error) {
    if (!stream.pending) {
      stream.pending = snapshot
      setStatus(stream, { phase: 'error', message: error.message })
    }
  } finally {
    stream.writing = false
    if (stream.pending && stream.pending !== snapshot) schedule(stream)
    else if (stream.pending && retryable && snapshot.retries < 2) {
      snapshot.retries += 1
      schedule(stream, snapshot.retries * 2000)
    }
  }
}

export function queueSharedDraft(record, title) {
  if (!record?.kind) return
  let stream = streams.get(record.key)
  if (!stream) {
    stream = {
      id: crypto.randomUUID(),
      editorToken: (crypto.randomUUID() + crypto.randomUUID()).replaceAll('-', ''),
      revision: 0,
    }
    streams.set(record.key, stream)
  }
  if (title) stream.title = title
  stream.pending = { record, title: stream.title, revision: ++stream.revision, retries: 0 }
  setStatus(stream, { phase: 'saving' })
  schedule(stream)
}

export function moveSharedDraft(from, to) {
  const stream = streams.get(from)
  if (!stream || from === to) return
  streams.set(to, stream)
  streams.delete(from)
  listeners.forEach((listen) => listen())
}

globalThis.window?.addEventListener('online', () => {
  for (const stream of streams.values()) {
    if (stream.pending) {
      setStatus(stream, { phase: 'saving' })
      schedule(stream)
    }
  }
})

globalThis.document?.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return
  for (const stream of streams.values()) {
    if (!stream.pending || !stream.timer || stream.writing) continue
    clearTimeout(stream.timer)
    stream.timer = null
    void save(stream)
  }
})
