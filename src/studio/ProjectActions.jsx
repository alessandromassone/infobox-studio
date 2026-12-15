import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { downloadDraftBackup } from './draftBackup.js'
import { IconChevronDown, IconCopy, IconDownload } from './Icons.jsx'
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
  const detailsRef = useRef(null)
  const summaryRef = useRef(null)
  const panelRef = useRef(null)
  const [copying, setCopying] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [panelAlign, setPanelAlign] = useState('end')
  const { label, tone } = saveState(draft)
  const conflicted = draft.shared.phase === 'conflict'
  const needsBackup = draft.status === 'error' && draft.shared.phase !== 'saved'
  const download = () => downloadDraftBackup({ ...draft.getSnapshot(), kind })

  const updatePanelAlignment = useCallback(() => {
    const details = detailsRef.current
    const panel = panelRef.current
    if (!details?.open || !panel) return
    if (window.getComputedStyle(panel).position === 'static') {
      setPanelAlign('end')
      return
    }
    const anchor = details.getBoundingClientRect()
    const panelWidth = panel.offsetWidth
    const fitsEnd = anchor.right - panelWidth >= 12
    const fitsStart = anchor.left + panelWidth <= window.innerWidth - 12
    setPanelAlign(!fitsEnd && fitsStart ? 'start' : 'end')
  }, [])

  useEffect(() => {
    if (!menuOpen) return undefined
    const rafId = requestAnimationFrame(updatePanelAlignment)

    const handlePointerDown = (event) => {
      const details = detailsRef.current
      if (details && event.target instanceof Node && !details.contains(event.target)) {
        details.open = false
      }
    }

    const handleKeyDown = (event) => {
      const details = detailsRef.current
      if (!details?.open) return
      if (event.key === 'Escape') {
        event.preventDefault()
        details.open = false
        summaryRef.current?.focus()
        return
      }
      if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && details.contains(document.activeElement)) {
        const items = [...details.querySelectorAll('.project-options-panel button:not(:disabled)')]
        if (!items.length) return
        event.preventDefault()
        const currentIndex = items.indexOf(document.activeElement)
        if (event.key === 'ArrowDown') {
          items[currentIndex < 0 ? 0 : (currentIndex + 1) % items.length].focus()
        } else {
          items[currentIndex <= 0 ? items.length - 1 : currentIndex - 1].focus()
        }
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', updatePanelAlignment)
    return () => {
      cancelAnimationFrame(rafId)
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', updatePanelAlignment)
    }
  }, [menuOpen, updatePanelAlignment])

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
      <details
        ref={detailsRef}
        className="project-options"
        onToggle={(event) => {
          const isOpen = event.currentTarget.open
          setMenuOpen(isOpen)
          if (isOpen) updatePanelAlignment()
        }}
      >
        <summary ref={summaryRef}>
          <span>Project options</span>
          <IconChevronDown size={13} />
        </summary>
        <div ref={panelRef} className="project-options-panel" data-align={panelAlign}>
          <p>Changes are saved automatically. Shared projects are visible to anyone who can open Infobox Studio.</p>
          {draft.isCopy && <p>You’re editing a separate copy of the shared project.</p>}
          {conflicted && <p>The shared project was updated elsewhere. Make a copy to share your edits.</p>}
          {draft.status === 'recovered' && <p>Both versions are available under Projects.</p>}
          {(draft.shared.phase === 'error' || draft.shared.phase === 'retry') && <p>Shared save unavailable. {draft.shared.message}</p>}
          {draft.status === 'error' && <p>Browser storage could not save these changes. {draft.storageIssue}</p>}
          <div className="project-options-actions">
            <button type="button" className="project-menu-action" onClick={download}>
              <IconDownload size={14} />
              <span>Download backup</span>
            </button>
            {!conflicted && (
              <button type="button" className="project-menu-action" disabled={copying} onClick={duplicate}>
                <IconCopy size={14} />
                <span>{copying ? 'Making a copy…' : 'Make a copy'}</span>
              </button>
            )}
          </div>
        </div>
      </details>
    </div>
  </div>
}
