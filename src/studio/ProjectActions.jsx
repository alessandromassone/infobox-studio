import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { downloadDraftBackup } from './draftBackup.js'
import { draftPath } from './projectRoutes.js'
import { makeDraft, persistDraft } from './projectStore.js'
import { queueSharedDraft, withSharedIdentity } from './sharedDrafts.js'
import './projects.css'

function saveState(draft) {
  if (draft.shared.phase === 'saved') return { label: 'Saved · Public', tone: 'saved' }
  if (draft.status === 'saving' || draft.shared.phase === 'saving') return { label: 'Saving…', tone: 'default' }
  if (draft.status === 'error') return { label: 'Backup needed', tone: 'warning' }
  if (draft.status === 'recovered') return { label: 'Versions recovered', tone: 'warning' }
  if (draft.shared.phase === 'conflict') return { label: 'Changes saved here', tone: 'warning' }
  if (draft.edited || draft.shared.phase === 'error' || draft.shared.phase === 'retry') {
    return { label: 'Saved on this device', tone: 'default' }
  }
  return { label: draft.isCopy ? 'Editing a copy' : 'Ready to edit', tone: 'default' }
}

export default function ProjectActions({ kind, draft }) {
  const navigate = useNavigate()
  const [copying, setCopying] = useState(false)
  const { label, tone } = saveState(draft)
  const conflicted = draft.shared.phase === 'conflict'
  const needsBackup = draft.status === 'error' && draft.shared.phase !== 'saved'
  const download = () => downloadDraftBackup({ ...draft.getSnapshot(), kind })

  async function duplicate() {
    setCopying(true)
    const snapshot = draft.getSnapshot()
    const copy = withSharedIdentity(makeDraft(`connector:${crypto.randomUUID()}`, snapshot.value, null, undefined, true, kind))
    await persistDraft(copy).catch(() => {
      // The copy can still open in memory and autosave to the shared library.
    })
    queueSharedDraft(copy, copy.value.title.trim())
    setCopying(false)
    navigate(draftPath(copy))
  }

  return <div className="project-actions">
    <div className="project-buttons">
      <span className="project-save-status" data-tone={tone} role="status">{label}</span>
      {needsBackup && <button type="button" className="st-btn st-btn--secondary" onClick={download}>Download backup</button>}
      {conflicted && <button type="button" className="st-btn st-btn--secondary" disabled={copying} onClick={duplicate}>Make a copy</button>}
      <details className="project-options">
        <summary>Project options</summary>
        <div className="project-options-panel">
          <p>Changes are saved automatically. Shared projects are visible to anyone who can open Infobox Studio.</p>
          {draft.isCopy && <p>You’re editing a separate copy of the shared project.</p>}
          {conflicted && <p>The shared project was updated elsewhere. Make a copy to share your edits.</p>}
          {draft.status === 'recovered' && <p>Both versions are available under Projects.</p>}
          {(draft.shared.phase === 'error' || draft.shared.phase === 'retry') && <p>Shared save unavailable. {draft.shared.message}</p>}
          {draft.status === 'error' && <p>Browser storage could not save these changes. {draft.storageIssue}</p>}
          <button type="button" className="project-text-button" onClick={download}>Download backup</button>
          {!conflicted && <button type="button" className="project-text-button" disabled={copying} onClick={duplicate}>Make a copy</button>}
        </div>
      </details>
    </div>
  </div>
}
