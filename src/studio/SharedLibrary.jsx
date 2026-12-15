import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { isDraftDocument } from './draftBackup.js'
import { ProjectLoading } from './Projects.jsx'
import { draftPath, isConnectorDraftId, projectKinds } from './projectRoutes.js'
import { makeDraft, persistDraft } from './projectStore.js'
import { sharedDraftPath } from './sharedDraftRules.js'
import './projects.css'

const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

export default function SharedLibrary() {
  const [page, setPage] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/shared-drafts?page=${page}`, { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error('Could not open the shared library.')
      const data = await response.json()
      if (!controller.signal.aborted) setResult(data)
    }).catch(() => {
      if (!controller.signal.aborted) setError('Could not open the shared library.')
    })
    return () => controller.abort()
  }, [page])

  const changePage = (next) => {
    setError('')
    setResult(null)
    setPage(next)
  }
  return <section className="project-library">
    <h1>Shared library</h1>
    <p>New edits are saved here and visible to anyone who can reach the app. Open a draft to work on an editable copy.</p>
    <Link className="st-btn st-btn--secondary" to="/projects">Local project library</Link>
    {error && <p role="status">{error}</p>}
    {!result && !error && <p role="status">Loading shared drafts…</p>}
    {result?.drafts.length === 0 && <p>No shared drafts yet.</p>}
    {result?.drafts.length > 0 && <ul className="project-list">
      {result.drafts.map((draft) => <li key={draft.id}>
        <Link to={sharedDraftPath(draft.id)}>{draft.title}</Link>
        <span>{projectKinds[draft.kind]} · {dateFormat.format(new Date(draft.updated_at))}</span>
      </li>)}
    </ul>}
    {(page > 0 || result?.hasMore) && <nav className="project-buttons" aria-label="Shared library pages">
      <button type="button" className="st-btn st-btn--secondary" disabled={page === 0} onClick={() => changePage(page - 1)}>Previous</button>
      <button type="button" className="st-btn st-btn--secondary" disabled={!result?.hasMore} onClick={() => changePage(page + 1)}>Next</button>
    </nav>}
  </section>
}

export function OpenSharedDraft() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const valid = isConnectorDraftId(id)
  useEffect(() => {
    if (!valid) return
    const controller = new AbortController()
    async function open() {
      const response = await fetch(`/api/shared-drafts?id=${id}`, { signal: controller.signal })
      if (!response.ok) throw new Error('Could not open this shared draft.')
      const { kind, document } = await response.json()
      if (!isDraftDocument(kind, document)) throw new Error('This shared infobox is invalid.')
      if (controller.signal.aborted) return
      const copy = makeDraft(`connector:${crypto.randomUUID()}`, document, null, undefined, false, kind)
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
  return <ProjectLoading error={valid ? error : 'Invalid shared draft address.'} />
}
