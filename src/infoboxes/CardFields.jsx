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
      <button type="button" disabled={first} title="Move up" aria-label={`Move up: ${title}`} onClick={() => move(-1)}>↑</button>
      <button type="button" disabled={last} title="Move down" aria-label={`Move down: ${title}`} onClick={() => move(1)}>↓</button>
      <button type="button" title="Remove" aria-label={`Remove: ${title}`} onClick={remove}>×</button>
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
  const fileReader = useRef(null)
  const patch = (data) => onChange((current) => ({ ...current, ...data }))
  const setSource = (src) => {
    fileReader.current?.abort()
    patch({ src })
  }
  return (
    <div className="card-media">
      <div className="card-add-line">
        <TextInput label="Image URL" value={value.src?.startsWith('data:') ? '' : value.src} onChange={setSource} />
        <input ref={fileInput} className="studio-sr-only" type="file" accept="image/*" aria-label="Upload image" tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files[0]
            if (!file?.type.startsWith('image/')) return
            fileReader.current?.abort()
            const reader = new FileReader()
            fileReader.current = reader
            reader.onload = () => patch({ src: reader.result })
            reader.readAsDataURL(file)
            event.target.value = ''
          }} />
        <button type="button" className="st-btn st-btn--secondary" onClick={() => fileInput.current.click()}>Upload</button>
        {value.src && <button type="button" className="st-btn st-btn--secondary" onClick={() => setSource('')}>Remove image</button>}
      </div>
      <TextInput label="Alt text" value={value.alt} onChange={(alt) => patch({ alt })} />
      <label className="card-check">
        <input type="checkbox" checked={Boolean(value.showCaption)} onChange={(event) => patch({ showCaption: event.target.checked })} />
        Show caption
      </label>
      {value.showCaption && <TextInput label="Caption" value={value.caption} onChange={(caption) => patch({ caption })} multiline />}
    </div>
  )
}

function ListFields({ value, onChange, hierarchical }) {
  return (
    <div className="card-list-editor">
      {value.map((item, index) => (
        <div key={item.id} className="card-list-line">
          <TextInput label={`Item ${index + 1}`} value={item.text}
            onChange={(text) => onChange(updateItem(value, item.id, { text }))} />
          {hierarchical && <label className="st-field">
            <span className="st-label">Level</span>
            <select className="st-input" value={item.level} onChange={(event) => onChange(updateItem(value, item.id, { level: Number(event.target.value) }))}>
              <option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option>
            </select>
          </label>}
          <MoveControls title={`Item ${index + 1}`} first={index === 0} last={index === value.length - 1}
            move={(offset) => onChange(reordered(value, index, offset))}
            remove={() => onChange(value.filter((current) => current.id !== item.id))} />
        </div>
      ))}
      <button type="button" className="st-btn st-btn--secondary"
        onClick={() => onChange([...value, { id: createId(), text: '', level: 0 }])}>Add item</button>
    </div>
  )
}

export default function CardFields({ kind, value, onChange, label = 'Content' }) {
  const patch = (data) => onChange({ ...value, ...data })
  switch (kind) {
    case 'divider':
      return null
    case 'image': case 'thumb': case 'inline':
      return <ImageFields value={value} onChange={onChange} />
    case 'link':
      return (
        <div className="st-field-grid">
          <TextInput label="Link text" value={value.text} onChange={(text) => patch({ text })} />
          <TextInput label="Link URL" value={value.url} onChange={(url) => patch({ url })} type="url" />
        </div>
      )
    case 'list': case 'tree':
      return <ListFields value={value} onChange={onChange} hierarchical={kind === 'tree'} />
    case 'navigation': case 'beforeAfter':
      return (
        <div className="st-field-grid">
          <TextInput label={kind === 'navigation' ? 'Previous election' : 'Before the election'} value={value.before} onChange={(before) => patch({ before })} />
          {kind === 'navigation' && <TextInput label="Current election" value={value.current} onChange={(current) => patch({ current })} />}
          <TextInput label={kind === 'navigation' ? 'Next election' : 'After the election'} value={value.after} onChange={(after) => patch({ after })} />
        </div>
      )
    case 'date': case 'color':
      return <TextInput label={label} type={kind} value={value} onChange={onChange} />
    default:
      return <TextInput label={label} value={value} onChange={onChange} multiline />
  }
}
