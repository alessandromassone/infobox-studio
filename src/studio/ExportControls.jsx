import { useEffect, useRef, useState } from 'react'
import { exportInfobox, printInfobox } from './export.js'
import { IconChevronDown } from './Icons.jsx'
import './export-controls.css'

export default function ExportControls({ targetRef, name }) {
  const detailsRef = useRef(null)
  const summaryRef = useRef(null)
  const [width, setWidth] = useState('90')
  const [busy, setBusy] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [message, setMessage] = useState('')
  const widthMm = Number(width)
  const validWidth = widthMm >= 25 && widthMm <= 300

  useEffect(() => {
    if (!menuOpen) return undefined
    const handlePointerDown = (event) => {
      const details = detailsRef.current
      if (details && event.target instanceof Node && !details.contains(event.target)) {
        details.open = false
      }
    }
    const handleKeyDown = (event) => {
      const details = detailsRef.current
      if (event.key === 'Escape' && details?.open) {
        event.preventDefault()
        details.open = false
        summaryRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  async function run(format) {
    if (!validWidth || busy) return
    setBusy(true)
    setMessage('')
    if (detailsRef.current?.open) detailsRef.current.open = false
    try {
      if (format === 'print') await printInfobox(targetRef.current, widthMm)
      else await exportInfobox(targetRef.current, name, format, widthMm)
    } catch (error) {
      setMessage(error.message || 'Export failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="export-controls">
      <div className="export-actions">
        <button className="export-primary" type="button" disabled={busy || !validWidth} onClick={() => run('pdf')}>
          {busy ? 'Exporting…' : 'Download PDF'}
        </button>
        <details
          ref={detailsRef}
          className="export-options"
          onToggle={(event) => setMenuOpen(event.currentTarget.open)}
        >
          <summary ref={summaryRef} aria-label="Export options" title="Export options">
            <IconChevronDown size={13} />
          </summary>
          <div className="export-menu">
            <label htmlFor="export-width">PDF width (mm)</label>
            <input id="export-width" type="number" min="25" max="300" step="0.5" value={width}
              aria-invalid={!validWidth} onChange={(event) => setWidth(event.target.value)} />
            {!validWidth && <small>Enter a width between 25 and 300 mm.</small>}
            <button type="button" disabled={busy} onClick={() => run('jpg')}>Download JPEG</button>
            <button type="button" disabled={busy || !validWidth} onClick={() => run('print')}>Print from browser</button>
          </div>
        </details>
      </div>
      {message && <div className="export-message" role="alert">{message}</div>}
    </div>
  )
}
