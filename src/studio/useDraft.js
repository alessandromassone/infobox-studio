import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useSearchParams } from 'react-router-dom'
import { isConnectorDraftId } from './projectRoutes.js'
import { loadDraft, makeDraft, persistDraft, storageErrorDetail } from './projectStore.js'
import { moveSharedDraft, queueSharedDraft, sharedDraftStatus, subscribeToSharedDrafts } from './sharedDrafts.js'

export default function useDraft(type, initialValue, { projectId, kind }) {
  const [params] = useSearchParams()
  const importId = !projectId && params.get('draft')
  const imported = typeof importId === 'string'
  const key = projectId ? `project:${projectId}` : imported ? `connector:${importId}` : type
  const shared = useSyncExternalStore(subscribeToSharedDrafts, () => sharedDraftStatus(key))
  const initializer = useRef(imported ? undefined : initialValue)
  const latest = useRef(null)
  const [record, setRecord] = useState(null)
  const [project, setProject] = useState(null)
  const [status, setStatus] = useState('loading')
  const [storageIssue, setStorageIssue] = useState('')
  const [error, setError] = useState(null)

  useEffect(() => {
    if (imported && !isConnectorDraftId(importId)) return
    let active = true
    loadDraft(key, projectId, kind, initializer.current).then((loaded) => {
      if (!active) return
      latest.current = loaded.record
      setRecord(loaded.record)
      setProject(loaded.project)
      setStatus(loaded.storageError ? 'error' : 'ready')
      setStorageIssue(storageErrorDetail(loaded.storageError))
    }).catch((error) => {
      if (active) setError(error.message)
    })
    return () => { active = false }
  }, [imported, importId, key, kind, projectId])

  const persist = useCallback((next, savedProject = project) => {
    const previous = latest.current
    latest.current = next
    setRecord(next)
    setStatus('saving')
    persistDraft(next, previous, savedProject).then((recovered) => {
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
  }, [project])

  const update = useCallback((action) => {
    const previous = latest.current
    if (!previous) return
    const value = typeof action === 'function' ? action(previous.value) : action
    const next = makeDraft(key, value, previous.baseRevision, previous, true, kind)
    persist(next)
    queueSharedDraft(next, project?.title)
  }, [key, kind, persist, project])

  const markProjectSaved = useCallback((nextProject) => {
    const previous = latest.current
    setProject(nextProject)
    persist(makeDraft(key, previous.value, nextProject.revision, previous, previous.value !== nextProject.document), nextProject)
  }, [key, persist])

  const prepareProject = useCallback(async (nextProject) => {
    let source = latest.current
    while (source.value !== nextProject.document) {
      await persistDraft(makeDraft(`project:${nextProject.id}`, source.value, nextProject.revision, source), undefined, nextProject)
      if (latest.current === source) break
      source = latest.current
    }
    moveSharedDraft(key, `project:${nextProject.id}`)
  }, [key])

  return [record?.value, update, {
    error: imported && !isConnectorDraftId(importId) ? 'Invalid draft address.' : error,
    status, storageIssue, shared, project, getSnapshot: () => latest.current, markProjectSaved, prepareProject,
    saveShared: (title) => queueSharedDraft(latest.current, title),
  }]
}
