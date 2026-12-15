import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { saveProject, storageErrorDetail } from './projectStore.js'
import { downloadDraftBackup } from './draftBackup.js'
import { projectPath } from './projectRoutes.js'
import { sharedDraftPath } from './sharedDraftRules.js'
import './projects.css'

const draftStatus = {
  saving: 'Saving draft…',
  saved: 'Draft saved on this device',
  recovered: 'Edits from another tab were found. Both versions are available, with one saved to the library as a recovered draft.',
  error: 'Could not save the draft to local storage. Download an editable backup before closing this tab.',
}

export default function ProjectActions({ kind, document, draft }) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [dialog, setDialog] = useState(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const open = (copy) => {
    const suggested = draft.project?.title || document.title || ''
    setName(copy && suggested ? `${suggested} (copy)` : suggested)
    setMessage('')
    setDialog({ copy })
  }

  async function save(event) {
    event.preventDefault()
    const title = name.trim()
    if (!title || busy) return
    const existing = dialog.copy ? null : draft.project
    setBusy(true)
    try {
      const snapshot = draft.getSnapshot()
      draft.saveShared(title)
      const saved = await saveProject({
        id: existing?.id, kind, title, snapshot,
        baseRevision: existing ? snapshot.baseRevision : null,
      })
      if (!saved) {
        setMessage('This project was updated in another tab. You can save your changes as a copy.')
        return
      }
      if (!existing) {
        await draft.prepareProject(saved)
        if (window.location.pathname === pathname && window.location.search === search) navigate(projectPath(saved))
      } else {
        draft.markProjectSaved(saved)
      }
      setDialog(null)
      setMessage('Project saved to the local library.')
    } catch (error) {
      const detail = storageErrorDetail(error)
      setMessage(`Could not save the project to local storage.${detail ? ` (${detail})` : ''}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="project-actions">
      <div className="project-buttons">
        <button type="button" className="st-btn st-btn--secondary" disabled={busy} onClick={() => open(false)}>
          {draft.project ? 'Save changes' : 'Save project'}
        </button>
        {draft.project && <button type="button" className="st-btn st-btn--secondary" disabled={busy} onClick={() => open(true)}>Save a copy</button>}
        <Link className="st-btn st-btn--secondary" to="/projects">Project library</Link>
        {(draft.status === 'error' || draft.shared.phase === 'error' || message.startsWith('Could not save')) &&
          <button type="button" className="st-btn st-btn--secondary" onClick={() => {
            downloadDraftBackup({ ...draft.getSnapshot(), kind })
          }}>Download draft backup</button>}
      </div>
      {draft.project && <p className="project-status">Project: {draft.project.title}</p>}
      <p className="project-status" role="status">{draftStatus[draft.status]}</p>
      {draft.status === 'error' && <p className="project-status">{draft.storageIssue}</p>}
      <p className="project-status" role="status">{message}</p>
      <p className="project-status" role="status">
        {draft.shared.phase === 'idle' && <>New edits are saved to the <Link to="/shared">public shared library</Link>.</>}
        {draft.shared.phase === 'saving' && 'Saving to the shared library…'}
        {draft.shared.phase === 'saved' && <>Saved to the <Link to={sharedDraftPath(draft.shared.id)}>shared library</Link>.</>}
        {draft.shared.phase === 'error' && `Shared autosave unavailable. ${draft.shared.message}`}
      </p>
      {dialog && (
        <form className="project-save-form" onSubmit={save}>
          <label className="st-field">
            <span className="st-label">Project name</span>
            <input autoFocus className="st-input" required value={name}
              disabled={busy} onChange={(event) => setName(event.target.value)} />
          </label>
          <div className="project-buttons">
            <button type="submit" className="st-btn st-btn--secondary" disabled={busy || !name.trim()}>
              {busy ? 'Saving…' : 'Save'}
            </button>
            <button type="button" className="st-btn st-btn--secondary" disabled={busy} onClick={() => {
              setDialog(null)
              setMessage('')
            }}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  )
}
