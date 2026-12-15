import { useId, useRef } from 'react'
import createId from './helpers/createId.js'

function updateItem(items, id, patch) {
  return items.map((item) => item.id === id ? { ...item, ...patch } : item)
}

export function reordered(items, index, offset) {
  const destination = index + offset
  if (destination < 0 || destination >= items.length) return items
  const next = [...items]
  const [item] = next.splice(index, 1)
  next.splice(destination, 0, item)
  return next
}

export function MoveControls({ title, move, remove, first, last }) {
  return (
    <div className="card-move-buttons">
      <button type="button" disabled={first} title="Sposta su" aria-label={`Sposta su: ${title}`} onClick={() => move(-1)}>↑</button>
      <button type="button" disabled={last} title="Sposta giù" aria-label={`Sposta giù: ${title}`} onClick={() => move(1)}>↓</button>
      <button type="button" title="Rimuovi" aria-label={`Rimuovi: ${title}`} onClick={remove}>×</button>
    </div>
  )
}

function TextInput({ label, value, onChange, type = 'text', multiline = false }) {
  const id = useId()
  const common = { id, value: value ?? '', onChange: (event) => onChange(event.target.value) }
  return (
    <label className="st-field" htmlFor={id}>
      <span className="st-label">{label}</span>
      {multiline ? <textarea {...common} className="st-textarea" rows={2} /> : <input {...common} type={type} className="st-input" />}
    </label>
  )
}

function ImageFields({ value, onChange }) {
  const fileInput = useRef(null)
  const patch = (data) => onChange({ ...value, ...data })
  return (
    <div className="card-media">
      <div className="card-add-line">
        <TextInput label="URL dell’immagine" value={value.src?.startsWith('data:') ? '' : value.src} onChange={(src) => patch({ src })} />
        <input ref={fileInput} className="studio-sr-only" type="file" accept="image/*" aria-label="Carica immagine" tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files[0]
            if (!file?.type.startsWith('image/')) return
            const reader = new FileReader()
            reader.onload = () => patch({ src: reader.result })
            reader.readAsDataURL(file)
            event.target.value = ''
          }} />
        <button type="button" className="st-btn st-btn--secondary" onClick={() => fileInput.current.click()}>Carica</button>
        {value.src && <button type="button" className="st-btn st-btn--secondary" onClick={() => patch({ src: '' })}>Rimuovi immagine</button>}
      </div>
      <TextInput label="Testo alternativo" value={value.alt} onChange={(alt) => patch({ alt })} />
      <label className="card-check">
        <input type="checkbox" checked={Boolean(value.showCaption)} onChange={(event) => patch({ showCaption: event.target.checked })} />
        Mostra didascalia
      </label>
      {value.showCaption && <TextInput label="Didascalia" value={value.caption} onChange={(caption) => patch({ caption })} multiline />}
    </div>
  )
}

function ListFields({ value, onChange, hierarchical }) {
  return (
    <div className="card-list-editor">
      {value.map((item, index) => (
        <div key={item.id} className="card-list-line">
          <TextInput label={`Voce ${index + 1}`} value={item.text}
            onChange={(text) => onChange(updateItem(value, item.id, { text }))} />
          {hierarchical && <label className="st-field">
            <span className="st-label">Livello</span>
            <select className="st-input" value={item.level} onChange={(event) => onChange(updateItem(value, item.id, { level: Number(event.target.value) }))}>
              <option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option>
            </select>
          </label>}
          <MoveControls title={`Voce ${index + 1}`} first={index === 0} last={index === value.length - 1}
            move={(offset) => onChange(reordered(value, index, offset))}
            remove={() => onChange(value.filter((current) => current.id !== item.id))} />
        </div>
      ))}
      <button type="button" className="st-btn st-btn--secondary"
        onClick={() => onChange([...value, { id: createId(), text: '', level: 0 }])}>Aggiungi voce</button>
    </div>
  )
}

export default function CardFields({ kind, value, onChange, label = 'Contenuto' }) {
  const patch = (data) => onChange({ ...value, ...data })
  switch (kind) {
    case 'divider':
      return null
    case 'image': case 'thumb': case 'inline':
      return <ImageFields value={value} onChange={onChange} />
    case 'link':
      return (
        <div className="st-field-grid">
          <TextInput label="Testo del collegamento" value={value.text} onChange={(text) => patch({ text })} />
          <TextInput label="URL del collegamento" value={value.url} onChange={(url) => patch({ url })} type="url" />
        </div>
      )
    case 'list': case 'tree':
      return <ListFields value={value} onChange={onChange} hierarchical={kind === 'tree'} />
    case 'navigation': case 'beforeAfter':
      return (
        <div className="st-field-grid">
          <TextInput label={kind === 'navigation' ? 'Elezione precedente' : 'Prima dell’elezione'} value={value.before} onChange={(before) => patch({ before })} />
          {kind === 'navigation' && <TextInput label="Elezione corrente" value={value.current} onChange={(current) => patch({ current })} />}
          <TextInput label={kind === 'navigation' ? 'Elezione successiva' : 'Dopo l’elezione'} value={value.after} onChange={(after) => patch({ after })} />
        </div>
      )
    case 'date': case 'color':
      return <TextInput label={label} type={kind} value={value} onChange={onChange} />
    default:
      return <TextInput label={label} value={value} onChange={onChange} multiline />
  }
}
