import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createBattle } from '../infoboxes/battle/battleModel.js'
import { readDraftBackup } from './draftBackup.js'
import { restoreLegacyProjects } from './projectCloud.js'
import { draftPath, projectKinds } from './projectRoutes.js'
import { listLocalEntries, makeDraft, persistDraft } from './projectStore.js'
import { sharedDraftPath } from './sharedDraftRules.js'
import './projects.css'

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' })
const projectDescriptions = {
  biography: 'People, careers and dates',
  election: 'Candidates, votes and results',
  battle: 'Forces, locations and outcomes',
}

export function ProjectLoading({ error }) {
  return <section className="project-library" aria-live="polite">
    <p>{error || 'Opening project…'}</p>
    {error && <Link className="st-btn st-btn--secondary" to="/">All projects</Link>}
  </section>
}

function combineProjects(locals, shared) {
  const localByShared = new Map()
  for (const project of locals) {
    if (!project.sharedId) continue
    const existing = localByShared.get(project.sharedId)
    if (!existing || (project.ownsShared && !existing.ownsShared) ||
      (project.ownsShared === existing.ownsShared && project.edited > existing.edited)) {
      localByShared.set(project.sharedId, project)
    }
  }

  const byId = new Map()
  for (const project of shared) {
    const local = localByShared.get(project.id)
    byId.set(project.id, {
      ...project, action: local ? 'Open' : 'Open a copy',
      href: local ? draftPath(local) : sharedDraftPath(project.id),
      edited: Math.max(Date.parse(project.updated_at), local?.edited ?? 0),
      title: local?.title || project.title,
    })
  }
  for (const project of locals) {
    const id = project.sharedId || project.key
    if (byId.has(id) || (project.sharedId && localByShared.get(project.sharedId) !== project)) continue
    byId.set(id, { ...project, id, action: 'Open', href: draftPath(project) })
  }
  return [...byId.values()].sort((a, b) => b.edited - a.edited)
}

export default function Projects() {
  const navigate = useNavigate()
  const fileInput = useRef(null)
  const [locals, setLocals] = useState(null)
  const [shared, setShared] = useState([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [sharedError, setSharedError] = useState('')
  const [importError, setImportError] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef(null)

  async function fetchProjects(nextPage, signal) {
    setLoading(true)
    setSharedError('')
    try {
      const response = await fetch(`/api/shared-drafts?page=${nextPage}`, {
        signal: typeof AbortSignal.any === 'function' ? AbortSignal.any([signal, AbortSignal.timeout(8000)]) : signal,
      })
      if (!response.ok) throw new Error()
      const data = await response.json()
      if (signal.aborted) return
      setShared((previous) => nextPage === 0 ? data.drafts : [
        ...new Map([...previous, ...data.drafts].map((project) => [project.id, project])).values(),
      ])
      setHasMore(data.hasMore)
      setPage(nextPage)
    } catch {
      if (!signal.aborted) setSharedError('Shared projects are temporarily unavailable.')
    } finally {
      if (!signal.aborted) setLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    request.current = controller
    void fetchProjects(0, controller.signal)
    const refresh = async () => {
      const items = await listLocalEntries()
      if (!controller.signal.aborted) setLocals(items)
    }
    void refresh()
    void restoreLegacyProjects().then((restored) => {
      if (restored && !controller.signal.aborted) return refresh()
    })
    return () => controller.abort()
  }, [])

  async function openNew(kind, document) {
    const draft = makeDraft(`connector:${crypto.randomUUID()}`, document, null, undefined, false, kind)
    await persistDraft(draft).catch(() => {
      // The new project can still open from memory when browser storage is unavailable.
    })
    if (!request.current?.signal.aborted) navigate(draftPath(draft))
  }

  async function start(kind) {
    setBusy(true)
    const document = kind === 'battle' ? createBattle() : { title: '', blocks: [] }
    try {
      await openNew(kind, document)
    } finally {
      setBusy(false)
    }
  }

  async function openBackup(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    setImportError('')
    try {
      const { kind, document } = readDraftBackup(await file.text())
      await openNew(kind, document)
    } catch {
      setImportError('Could not open this Infobox Studio backup.')
    } finally {
      setBusy(false)
    }
  }

  const projects = combineProjects(locals ?? [], shared)
  return <section className="project-library projects-home" aria-labelledby="projects-title">
    <h1 id="projects-title">Projects</h1>
    <div className="projects-layout">
      <section className="projects-panel" aria-labelledby="new-project-title">
        <h2 id="new-project-title">New project</h2>
        <div className="project-types">
          {Object.entries(projectKinds).map(([kind, label]) => (
            <button type="button" className="project-type" key={kind} disabled={busy} onClick={() => start(kind)}>
              <span><strong>{label}</strong><small>{projectDescriptions[kind]}</small></span>
              <span aria-hidden="true">→</span>
            </button>
          ))}
        </div>
        <p className="projects-note">Edits are saved automatically and shared with anyone who can open this app.</p>
      </section>
      <section className="projects-panel projects-existing" aria-labelledby="open-project-title">
        <div className="projects-list-heading">
          <h2 id="open-project-title">Open project</h2>
          <input ref={fileInput} hidden type="file" accept=".json,application/json" onChange={openBackup} />
          <button type="button" className="project-text-button" disabled={busy}
            onClick={() => fileInput.current.click()}>Import backup</button>
        </div>
        {importError && <p role="status">{importError}</p>}
        {projects.length === 0 && (loading || !locals) && <p className="projects-empty" role="status">Loading projects…</p>}
        {projects.length === 0 && !loading && locals && !sharedError &&
          <p className="projects-empty">No projects yet. Choose a type to start.</p>}
        {projects.length > 0 && <ul className="project-list">
          {projects.map((project) => <li key={project.id}>
            <Link to={project.href} className="project-row">
              <span className="project-row-name">
                <strong>{project.title || `Untitled ${projectKinds[project.kind].toLowerCase()}`}</strong>
                <small>{projectKinds[project.kind]}{project.edited > 0 && ` · ${dateFormatter.format(project.edited)}`}</small>
              </span>
              <span className="project-row-action">{project.action}<span aria-hidden="true"> →</span></span>
            </Link>
          </li>)}
        </ul>}
        {sharedError && <p className="projects-feedback" role="status">
          {sharedError} <button type="button" className="project-text-button"
            onClick={() => fetchProjects(shared.length ? page + 1 : 0, request.current.signal)}>Retry</button>
        </p>}
        {hasMore && !sharedError && <button type="button" className="project-text-button project-more" disabled={loading}
          onClick={() => fetchProjects(page + 1, request.current.signal)}>Load more</button>}
      </section>
    </div>
  </section>
}
