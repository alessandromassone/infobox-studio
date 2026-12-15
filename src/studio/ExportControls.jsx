import { useState } from 'react'
import { exportInfobox, printInfobox } from './export.js'
import './export-controls.css'

export default function ExportControls({ targetRef, name }) {
  const [width, setWidth] = useState('90')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const widthMm = Number(width)
  const validWidth = widthMm >= 25 && widthMm <= 300

  async function run(format) {
    if (!validWidth || busy) return
    setBusy(true)
    setMessage('')
    try {
      if (format === 'print') await printInfobox(targetRef.current, widthMm)
      else await exportInfobox(targetRef.current, name, format, widthMm)
    } catch (error) {
      setMessage(error.message || 'Esportazione non riuscita.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="export-controls">
      <div className="export-actions">
        <button className="export-primary" type="button" disabled={busy || !validWidth} onClick={() => run('pdf')}>
          {busy ? 'Esportazione…' : 'Scarica PDF'}
        </button>
        <details className="export-options">
          <summary aria-label="Opzioni di esportazione" title="Opzioni di esportazione">▾</summary>
          <div className="export-menu">
            <label htmlFor="export-width">Larghezza PDF (mm)</label>
            <input id="export-width" type="number" min="25" max="300" step="0.5" value={width}
              aria-invalid={!validWidth} onChange={(event) => setWidth(event.target.value)} />
            {!validWidth && <small>Inserisci un valore da 25 a 300 mm.</small>}
            <button type="button" disabled={busy} onClick={() => run('jpg')}>Scarica JPEG</button>
            <button type="button" disabled={busy || !validWidth} onClick={() => run('print')}>Stampa dal browser</button>
          </div>
        </details>
      </div>
      {message && <div className="export-message" role="alert">{message}</div>}
    </div>
  )
}
