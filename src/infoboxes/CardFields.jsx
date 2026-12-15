import { useId, useRef } from 'react'
import { IconArrowDown, IconArrowUp, IconClose, IconPlus, IconTrash, IconUpload } from '../studio/Icons.jsx'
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
  const label = title || 'item'
  return (
    <div className="card-move-buttons" role="group" aria-label={`Actions for ${label}`}>
      <button
        type="button"
        className="st-icon-btn"
        disabled={first}
        title="Move up"
        aria-label={`Move up: ${label}`}
        onClick={() => move(-1)}
      >
        <IconArrowUp size={13} />
      </button>
      <button
        type="button"
        className="st-icon-btn"
        disabled={last}
        title="Move down"
        aria-label={`Move down: ${label}`}
        onClick={() => move(1)}
      >
        <IconArrowDown size={13} />
      </button>
      <button
        type="button"
        className="st-icon-btn st-icon-btn--danger"
        title="Remove"
        aria-label={`Remove: ${label}`}
        onClick={remove}
      >
        <IconTrash size={14} />
      </button>
    </div>
  )
}

function TextInput({ label, value, onChange, type = 'text', multiline = false, placeholder = '', compact = false }) {
  const id = useId()
  const common = {
    id,
    value: value ?? '',
    placeholder,
    onChange: (event) => onChange(event.target.value),
  }
  return (
    <label className="st-field" htmlFor={id}>
      {label && <span className="st-label">{label}</span>}
      {multiline ? (
        <textarea {...common} className={`st-textarea${compact ? ' card-textarea--compact' : ''}`} rows={compact ? 1 : 2} />
      ) : (
        <input {...common} type={type} className={`st-input${compact ? ' st-input--compact' : ''}`} />
      )}
    </label>
  )
}

function ColorField({ label, value, onChange }) {
  const id = useId()
  const colorValue = /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#295ca0'
  return (
    <div className="card-color-field">
      {label && <label className="st-label" htmlFor={id}>{label}</label>}
      <div className="card-color-inputs">
        <input
          type="color"
          className="card-color-swatch"
          aria-label={label ? `${label} swatch` : 'Pick colour'}
          value={colorValue}
          onChange={(event) => onChange(event.target.value)}
        />
        <input
          id={id}
          type="text"
          className="st-input st-input--compact card-color-hex"
          value={value ?? ''}
          placeholder="#295ca0"
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    </div>
  )
}

function ImageFields({ value, onChange }) {
  const fileInput = useRef(null)
  const fileReader = useRef(null)
  const srcId = useId()
  const isDataUrl = typeof value.src === 'string' && value.src.startsWith('data:')
  const patch = (data) => onChange((current) => ({ ...current, ...data }))
  const setSource = (src) => {
    fileReader.current?.abort()
    patch({ src })
  }

  return (
    <div className="card-media">
      <div className="st-field">
        <label className="st-label" htmlFor={srcId}>Image source</label>
        <div className="st-media-row">
          <input
            id={srcId}
            type="text"
            inputMode="url"
            className="st-input"
            value={isDataUrl ? '' : value.src || ''}
            placeholder={isDataUrl ? 'Image uploaded from device' : 'https://upload.wikimedia.org/...'}
            onChange={(event) => setSource(event.target.value)}
          />
          <input
            ref={fileInput}
            className="studio-sr-only"
            type="file"
            accept="image/*"
            aria-label="Upload image"
            tabIndex={-1}
            onChange={(event) => {
              const file = event.target.files[0]
              if (!file?.type.startsWith('image/')) return
              fileReader.current?.abort()
              const reader = new FileReader()
              fileReader.current = reader
              reader.onload = () => patch({ src: reader.result })
              reader.readAsDataURL(file)
              event.target.value = ''
            }}
          />
          <button type="button" className="st-btn st-btn--secondary" onClick={() => fileInput.current.click()}>
            <IconUpload size={14} />
            <span>Upload</span>
          </button>
          {value.src && (
            <button
              type="button"
              className="st-btn st-btn--ghost st-btn--icon"
              aria-label="Remove image"
              title="Remove image"
              onClick={() => setSource('')}
            >
              <IconClose size={14} />
            </button>
          )}
        </div>
        {value.src && (
          <div className="st-media-preview">
            <img src={value.src} alt={value.alt || 'Image preview'} className="st-media-thumb" />
            <span className="st-media-meta">
              {isDataUrl ? 'Uploaded from device' : 'Image from path or URL'}
            </span>
          </div>
        )}
      </div>
      <div className="card-media-meta">
        <TextInput label="Alt text" value={value.alt} placeholder="Brief description for accessibility" onChange={(alt) => patch({ alt })} />
        <label className="card-check">
          <input type="checkbox" checked={Boolean(value.showCaption)} onChange={(event) => patch({ showCaption: event.target.checked })} />
          <span>Show caption below image</span>
        </label>
        {value.showCaption && <TextInput label="Caption" value={value.caption} placeholder="Optional caption" onChange={(caption) => patch({ caption })} multiline />}
      </div>
    </div>
  )
}

function ListFields({ value, onChange, hierarchical }) {
  return (
    <div className="card-list-editor">
      {value.map((item, index) => (
        <div key={item.id} className="card-list-line">
          <TextInput
            label={`Item ${index + 1}`}
            value={item.text}
            placeholder="List item"
            compact
            onChange={(text) => onChange(updateItem(value, item.id, { text }))}
          />
          {hierarchical && (
            <label className="st-field card-level-field">
              <span className="st-label">Level</span>
              <select
                className="st-select st-select--compact"
                value={item.level}
                onChange={(event) => onChange(updateItem(value, item.id, { level: Number(event.target.value) }))}
              >
                <option value="0">0</option>
                <option value="1">1</option>
                <option value="2">2</option>
                <option value="3">3</option>
              </select>
            </label>
          )}
          <MoveControls
            title={`Item ${index + 1}`}
            first={index === 0}
            last={index === value.length - 1}
            move={(offset) => onChange(reordered(value, index, offset))}
            remove={() => onChange(value.filter((current) => current.id !== item.id))}
          />
        </div>
      ))}
      <div>
        <button
          type="button"
          className="st-btn st-btn--secondary st-btn--compact"
          onClick={() => onChange([...value, { id: createId(), text: '', level: 0 }])}
        >
          <IconPlus size={13} />
          <span>Add item</span>
        </button>
      </div>
    </div>
  )
}

export default function CardFields({ kind, value, onChange, label = 'Value', compact = false }) {
  const patch = (data) => onChange({ ...value, ...data })
  switch (kind) {
    case 'divider':
      return null
    case 'image': case 'thumb': case 'inline':
      return <ImageFields value={value} onChange={onChange} />
    case 'link':
      return (
        <div className="st-field-grid">
          <TextInput label="Link text" value={value.text} placeholder="Display text" onChange={(text) => patch({ text })} />
          <TextInput label="Link URL" value={value.url} placeholder="https://..." onChange={(url) => patch({ url })} type="url" />
        </div>
      )
    case 'list': case 'tree':
      return <ListFields value={value} onChange={onChange} hierarchical={kind === 'tree'} />
    case 'navigation': case 'beforeAfter':
      return (
        <div className="st-field-grid">
          <TextInput
            label={kind === 'navigation' ? 'Previous election' : 'Before'}
            value={value.before}
            onChange={(before) => patch({ before })}
          />
          {kind === 'navigation' && (
            <TextInput label="Current election" value={value.current} onChange={(current) => patch({ current })} />
          )}
          <TextInput
            label={kind === 'navigation' ? 'Next election' : 'After'}
            value={value.after}
            onChange={(after) => patch({ after })}
          />
        </div>
      )
    case 'color':
      return <ColorField label={label} value={value} onChange={onChange} />
    case 'date':
      return <TextInput label={label} type="date" value={value} onChange={onChange} compact={compact} />
    default:
      return <TextInput label={label} value={value} onChange={onChange} multiline compact={compact} />
  }
}
