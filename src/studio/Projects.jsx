import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { downloadDraftBackup, readDraftBackup } from './draftBackup.js'
import { cloudConfigured, syncProjects } from './projectCloud.js'
import { draftPath, projectKinds, projectPath } from './projectRoutes.js'
import { listRecoverableDrafts, listProjects, makeDraft, persistDraft } from './projectStore.js'
import './projects.css'

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

export function ProjectLoading({ error }) {
  return <section className="project-library" aria-live="polite">
    <p>{error || 'Loading infobox…'}</p>
    {error && <Link className="st-btn st-btn--secondary" to="/projects">Go to the project library</Link>}
  </section>
}

export default function Projects() {
  const navigate = useNavigate()
  const fileInput = useRef(null)
  const [projects, setProjects] = useState(null)
  const [message, setMessage] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [backupStatus, setBackupStatus] = useState('')
  const [openingBackup, setOpeningBackup] = useState(false)
  const recoverable = listRecoverableDrafts()

  useEffect(() => {
    let active = true
    listProjects().then((items) => {
      if (active) setProjects(items)
    }).catch(() => {
      if (active) setMessage('Could not open the local library.')
    })
    return () => { active = false }
  }, [])

  async function sync() {
    setSyncing(true)
    setMessage('Syncing…')
    try {
      const { conflicts, failures } = await syncProjects()
      setProjects(await listProjects())
      const issues = []
      if (conflicts) issues.push(`Cloud conflicts: ${conflicts}. Your local versions are still in the library and can be saved as copies.`)
      if (failures) issues.push(`Projects to retry: ${failures}.`)
      setMessage(issues.join(' ') || 'Library synced.')
    } catch {
      setMessage('Sync failed. Your local projects are still available.')
    } finally {
      setSyncing(false)
    }
  }

  async function openBackup(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    setOpeningBackup(true)
    setBackupStatus('')
    try {
      const { kind, document } = readDraftBackup(await file.text())
      const draft = makeDraft(`connector:${crypto.randomUUID()}`, document, null, undefined, true, kind)
      await persistDraft(draft).catch(() => {
        // The editor can still reopen the draft held in memory.
      })
      if (window.location.pathname === '/projects') navigate(draftPath(draft))
    } catch {
      setBackupStatus('Could not open this Infobox Studio backup.')
    } finally {
      setOpeningBackup(false)
    }
  }

  return (
    <section className="project-library">
      <h1>Project library</h1>
      <p>Drafts are saved automatically in this browser. Use “Save project” in the editor to add an infobox to your library.</p>
      <nav className="project-buttons" aria-label="Drafts by type">
        <Link className="st-btn st-btn--secondary" to="/shared">Shared library</Link>
        {Object.entries(projectKinds).map(([kind, label]) => (
          <Link className="st-btn st-btn--secondary" key={kind} to={`/${kind}`}>{label} draft</Link>
        ))}
      </nav>
      {recoverable.length > 0 && <section className="project-recovery" aria-labelledby="project-recovery-heading">
        <h2 id="project-recovery-heading">Draft recovery</h2>
        <p>Resume editing or download a backup before closing this tab.</p>
        <ul className="project-list">
          {recoverable.map((draft) => <li key={draft.key}>
            <div className="project-buttons">
              <Link to={draftPath(draft)}>{draft.value.title || projectKinds[draft.kind]}</Link>
              <button type="button" className="st-btn st-btn--secondary"
                onClick={() => downloadDraftBackup(draft)}>Download draft backup</button>
            </div>
          </li>)}
        </ul>
      </section>}
      <div className="project-buttons project-backup-actions">
        <input ref={fileInput} hidden type="file" accept=".json,application/json" onChange={openBackup} />
        <button type="button" className="st-btn st-btn--secondary" disabled={openingBackup}
          onClick={() => fileInput.current.click()}>{openingBackup ? 'Opening…' : 'Open draft backup'}</button>
      </div>
      {backupStatus && <p role="status">{backupStatus}</p>}
      <div className="project-cloud">
        <h2>Cloud sync</h2>
        <p>{cloudConfigured
          ? 'Cloud sync uses a private, anonymous account linked to this browser. Clearing site data removes access to your cloud library.'
          : 'Cloud sync is unavailable. You can still save and open projects in this browser.'}</p>
        {cloudConfigured && <button type="button" className="st-btn st-btn--secondary" disabled={syncing} onClick={sync}>Sync to cloud</button>}
      </div>
      <p role="status">{message}</p>
      {projects?.length === 0 && <p>Your project library is empty.</p>}
      {!projects && !message && <p>Loading projects…</p>}
      {projects?.length > 0 && <ul className="project-list">
        {[...projects].sort((a, b) => b.edited - a.edited).map((project) => (
          <li key={project.id}>
            <Link to={projectPath(project)}>{project.title}</Link>
            <span>{projectKinds[project.kind]} · {dateFormatter.format(project.edited)} · {project.dirty ? 'Local' : 'Synced'}</span>
          </li>
        ))}
      </ul>}
    </section>
  )
}
