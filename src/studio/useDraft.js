import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router-dom'
import { isConnectorDraftId } from './projectRoutes.js'
import { loadDraft, makeDraft, persistDraft, storageErrorDetail } from './projectStore.js'
import { queueSharedDraft, resumeSharedDraft, sharedDraftStatus, subscribeToSharedDrafts, withSharedIdentity } from './sharedDrafts.js'

export default function useDraft(type, initialValue, { projectId, kind }) {
  const [params] = useSearchParams()
  const importId = !projectId && params.get('draft')
  const imported = typeof importId === 'string'
  const key = projectId ? `project:${projectId}` : imported ? `connector:${importId}` : type
  const shared = useSyncExternalStore(subscribeToSharedDrafts, () => sharedDraftStatus(key))
  const initializer = useRef(imported ? undefined : initialValue)
  const latest = useRef(null)
  const legacyTitle = useRef('')
  const [record, setRecord] = useState(null)
  const [status, setStatus] = useState('loading')
  const [storageIssue, setStorageIssue] = useState('')
  const [error, setError] = useState(null)

  useEffect(() => {
    if (imported && !isConnectorDraftId(importId)) return
    let active = true
    loadDraft(key, projectId, kind, initializer.current).then((loaded) => {
      if (!active) return
      latest.current = loaded.record
      legacyTitle.current = loaded.project?.title || ''
      setRecord(loaded.record)
      setStatus(loaded.storageError ? 'error' : 'ready')
      setStorageIssue(storageErrorDetail(loaded.storageError))
      resumeSharedDraft(loaded.record, loaded.record.value.title.trim() || legacyTitle.current)
    }).catch((error) => {
      if (active) setError(error.message)
    })
    return () => { active = false }
  }, [imported, importId, key, kind, projectId])

  const update = useCallback((action) => {
    const previous = latest.current
    if (!previous) return
    const value = typeof action === 'function' ? action(previous.value) : action
    const next = withSharedIdentity(makeDraft(key, value, previous.baseRevision, previous, true, kind))
    latest.current = next
    setRecord(next)
    setStatus('saving')
    persistDraft(next, previous).then((recovered) => {
      if (latest.current === next) {
        setStatus(recovered ? 'recovered' : 'saved')
        setStorageIssue('')
      }
    }).catch((error) => {
      if (latest.current === next) {
        setStatus('error')
        setStorageIssue(storageErrorDetail(error))
      }
    })
    queueSharedDraft(next, value.title.trim() || legacyTitle.current)
  }, [key, kind])

  return [record?.value, update, {
    error: imported && !isConnectorDraftId(importId) ? 'Invalid project address.' : error,
    status, storageIssue, shared, edited: Boolean(record?.dirty), isCopy: Boolean(record?.sourceSharedId),
    getSnapshot: () => latest.current,
  }]
}
