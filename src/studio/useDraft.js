import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { isConnectorDraftId } from './projectRoutes.js'
import { loadDraft, makeDraft, persistDraft } from './projectStore.js'

export default function useDraft(type, initialValue, { projectId, kind }) {
  const [params] = useSearchParams()
  const importId = !projectId && params.get('draft')
  const imported = typeof importId === 'string'
  const key = projectId ? `project:${projectId}` : imported ? `connector:${importId}` : type
  const initializer = useRef(imported ? undefined : initialValue)
  const latest = useRef(null)
  const [record, setRecord] = useState(null)
  const [project, setProject] = useState(null)
  const [status, setStatus] = useState('loading')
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
    }).catch((error) => {
      if (active) setError(error.message)
    })
    return () => { active = false }
  }, [imported, importId, key, kind, projectId])

  const persist = useCallback((next) => {
    const previous = latest.current
    latest.current = next
    setRecord(next)
    setStatus('saving')
    persistDraft(next, previous).then((recovered) => {
      if (latest.current === next) setStatus(recovered ? 'recovered' : 'saved')
    }).catch(() => {
      if (latest.current === next) setStatus('error')
    })
  }, [])

  const update = useCallback((action) => {
    const previous = latest.current
    if (!previous) return
    const value = typeof action === 'function' ? action(previous.value) : action
    persist(makeDraft(key, value, previous.baseRevision, previous))
  }, [key, persist])

  const markProjectSaved = useCallback((nextProject) => {
    const previous = latest.current
    setProject(nextProject)
    persist(makeDraft(key, previous.value, nextProject.revision, previous, previous.value !== nextProject.document))
  }, [key, persist])

  const prepareProject = useCallback(async (nextProject) => {
    let source = latest.current
    while (source.value !== nextProject.document) {
      await persistDraft(makeDraft(`project:${nextProject.id}`, source.value, nextProject.revision, source))
      if (latest.current === source) break
      source = latest.current
    }
  }, [])

  return [record?.value, update, {
    error: imported && !isConnectorDraftId(importId) ? 'Invalid draft address.' : error,
    status, project, getSnapshot: () => latest.current, markProjectSaved, prepareProject,
  }]
}
