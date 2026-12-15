import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ProjectLoading } from './Projects.jsx'
import { isConnectorDraftId, projectKinds } from './projectRoutes.js'
import { stageConnectorDraft } from './projectStore.js'

export default function ImportDraft({ token }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const valid = /^[A-Za-z0-9_-]{43}$/.test(token)

  useEffect(() => {
    if (!valid) return
    const controller = new AbortController()

    async function open() {
      const response = await fetch('/api/connector-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
        signal: controller.signal,
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      if (!isConnectorDraftId(data.id) || !Object.hasOwn(projectKinds, data.kind) || !data.document) {
        throw new Error('This draft could not be opened.')
      }
      if (controller.signal.aborted) return
      await stageConnectorDraft(data)
      if (!controller.signal.aborted) navigate(`/${data.kind}?draft=${data.id}`, { replace: true })
    }

    open().catch((issue) => {
      if (!controller.signal.aborted) setError(issue.message || 'This draft could not be opened.')
    })
    return () => controller.abort()
  }, [navigate, token, valid])

  return <ProjectLoading error={valid ? error : 'This connector link is invalid.'} />
}
