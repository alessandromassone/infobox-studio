import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { isDraftDocument } from './draftBackup.js'
import { ProjectLoading } from './Projects.jsx'
import { draftPath, isConnectorDraftId } from './projectRoutes.js'
import { listLocalEntries, makeDraft, persistDraft } from './projectStore.js'

export function OpenSharedDraft() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const valid = isConnectorDraftId(id)

  useEffect(() => {
    if (!valid) return
    const controller = new AbortController()
    async function open() {
      const matches = (await listLocalEntries()).filter(({ sharedId }) => sharedId === id)
      const existing = matches.find(({ ownsShared }) => ownsShared) ?? matches[0]
      if (controller.signal.aborted) return
      if (existing) {
        navigate(draftPath(existing), { replace: true })
        return
      }
      const response = await fetch(`/api/shared-drafts?id=${id}`, { signal: controller.signal })
      if (!response.ok) throw new Error('Could not open this shared project.')
      const { kind, document } = await response.json()
      if (!isDraftDocument(kind, document)) throw new Error('This shared infobox is invalid.')
      if (controller.signal.aborted) return
      const copy = {
        ...makeDraft(`connector:${crypto.randomUUID()}`, document, null, undefined, false, kind),
        sourceSharedId: id,
      }
      await persistDraft(copy).catch(() => {
        // The editable copy can still open from memory when browser storage is unavailable.
      })
      if (!controller.signal.aborted) navigate(draftPath(copy), { replace: true })
    }
    open().catch((problem) => {
      if (!controller.signal.aborted) setError(problem.message)
    })
    return () => controller.abort()
  }, [id, navigate, valid])

  return <ProjectLoading error={valid ? error : 'Invalid shared project address.'} />
}
