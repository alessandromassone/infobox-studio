import { useId, useState } from 'react'
import { useParams } from 'react-router-dom'
import ProjectActions from '../studio/ProjectActions.jsx'
import { ProjectLoading } from '../studio/Projects.jsx'
import Workspace from '../studio/Workspace.jsx'
import useDraft from '../studio/useDraft.js'
import CardFields, { MoveControls, reordered } from './CardFields.jsx'
import CardPreview from './CardPreview.jsx'
import {
  biographyTemplates, electionTemplates, electionTypes, initialValue, labels,
  makeBlock, makeColumn, makeRow, standardTypes, starter,
} from './cardModel.js'
import './card-builder.css'

const draggableType = 'application/x-infobox-field'

function Palette({ kind, onAdd, onTemplate }) {
  const types = kind === 'biography' ? standardTypes : [...electionTypes, 'election']
  const templates = kind === 'biography' ? biographyTemplates : electionTemplates
  return (
    <div className="card-palette">
      <details open>
        <summary>Templates</summary>
        <div className="card-options">
          {templates.map(({ title, make }) => <button key={title} type="button" className="st-btn st-btn--secondary"
            onClick={() => onTemplate(make())}>+ {title}</button>)}
        </div>
      </details>
      <details open>
        <summary>Add fields</summary>
        <div className="card-options">
          {[...types, 'group'].map((type) => <button key={type} type="button" className="st-btn st-btn--secondary"
            draggable onDragStart={(event) => {
              event.dataTransfer.effectAllowed = 'copy'
              event.dataTransfer.setData(draggableType, type)
            }}
            onClick={() => onAdd(type)}>+ {labels[type]}</button>)}
        </div>
      </details>
    </div>
  )
}

function FieldSelect({ label, types, onSelect }) {
  const id = useId()
  return (
    <label className="st-field card-field-select" htmlFor={id}>
      <span className="st-label">{label}</span>
      <select id={id} className="st-input" value="" onChange={(event) => {
        if (event.target.value) onSelect(event.target.value)
      }}>
        <option value="">Choose a field type</option>
        {types.map((kind) => <option key={kind} value={kind}>{labels[kind]}</option>)}
      </select>
    </label>
  )
}

function dropHandlers(types, onDrop) {
  return {
    onDragOver(event) {
      if (event.dataTransfer.types.includes(draggableType)) event.preventDefault()
    },
    onDrop(event) {
      const field = event.dataTransfer.getData(draggableType)
      if (!field) return
      event.preventDefault()
      event.stopPropagation()
      if (types.includes(field)) onDrop(field)
    },
  }
}

function ElectionEditor({ block, update }) {
  const [selected, setSelected] = useState(block.columns[0].id)
  const { columns, rows } = block
  const activeColumn = columns.find(({ id }) => id === selected) || columns[0]
  const active = activeColumn.id
  const activeIndex = columns.indexOf(activeColumn)
  const types = ['text', 'date', 'link', 'image', 'thumb', 'inline', 'color', 'full', 'divider']
  const addRow = (kind) => update({ rows: [...rows, makeRow(kind, columns)] })
  const editRow = (id, patch) => update((current) => ({
    rows: current.rows.map((row) => row.id === id
      ? { ...row, ...(typeof patch === 'function' ? patch(row, current.columns) : patch) }
      : row),
  }))
  const addColumn = () => {
    const column = makeColumn()
    update({
      columns: [...columns, column],
      rows: rows.map((row) => row.mode === 'wide' ? row
        : { ...row, cells: { ...row.cells, [column.id]: initialValue(row.kind) } }),
    })
    setSelected(column.id)
  }
  const removeColumn = () => {
    if (columns.length < 2) return
    const next = columns.filter(({ id }) => id !== active)
    update({
      columns: next,
      rows: rows.map((row) => {
        const cells = { ...row.cells }
        delete cells[active]
        return { ...row, cells }
      }),
    })
    setSelected(next[Math.max(0, activeIndex - 1)].id)
  }
  const changeRowMode = (row) => {
    if (row.mode === 'cells') {
      editRow(row.id, { mode: 'wide', wideValue: row.cells[active] })
    } else {
      editRow(row.id, { mode: 'cells', cells: { ...row.cells, [active]: row.wideValue } })
    }
  }

  return (
    <div className="card-election-editor" {...dropHandlers(types, addRow)}>
      <div className="card-column-controls">
        <label className="st-field">
          <span className="st-label">Column to edit</span>
          <select className="st-input" value={active} onChange={(event) => setSelected(event.target.value)}>
            {columns.map(({ id }, index) => <option key={id} value={id}>Column {index + 1} of {columns.length}</option>)}
          </select>
        </label>
        <button type="button" className="st-btn st-btn--secondary" disabled={columns.length >= 12} onClick={addColumn}>Add column</button>
        <button type="button" className="st-btn st-btn--secondary" disabled={columns.length < 2} onClick={removeColumn}>Remove column</button>
      </div>
      <FieldSelect label="Add row" types={types} onSelect={addRow} />
      {rows.map((row, index) => {
        const value = row.mode === 'wide' ? row.wideValue : row.cells[active] ?? initialValue(row.kind)
        return (
          <details className="card-electoral-row" key={row.id}>
            <summary>{row.label || labels[row.kind]}{row.mode === 'wide' && <small>Full width</small>}</summary>
            <div className="card-electoral-row-body">
              <div className="card-block-heading">
                <label className="st-field">
                  <span className="st-label">Row label</span>
                  <input className="st-input" value={row.label} onChange={(event) => editRow(row.id, { label: event.target.value })} />
                </label>
                <MoveControls title={row.label} first={!index} last={index === rows.length - 1}
                  move={(offset) => update({ rows: reordered(rows, index, offset) })}
                  remove={() => update({ rows: rows.filter(({ id }) => id !== row.id) })} />
              </div>
              <CardFields kind={row.kind} value={value}
                onChange={(next) => editRow(row.id, (current, columns) => {
                  if (row.mode !== current.mode) return {}
                  if (row.mode === 'wide') {
                    return { wideValue: typeof next === 'function' ? next(current.wideValue) : next }
                  }
                  if (!columns.some(({ id }) => id === active)) return {}
                  const previous = current.cells[active] ?? initialValue(current.kind)
                  const value = typeof next === 'function' ? next(previous) : next
                  return { cells: { ...current.cells, [active]: value } }
                })} />
              <div className="card-options">
                <button type="button" className="st-btn st-btn--secondary" onClick={() => changeRowMode(row)}>
                  {row.mode === 'wide' ? 'Split across columns' : 'Show at full width'}
                </button>
                {row.mode !== 'wide' && columns.length > 1 && <button type="button" className="st-btn st-btn--secondary"
                  onClick={() => editRow(row.id, { cells: Object.fromEntries(columns.map(({ id }) => [id, value])) })}>
                  Copy value to the other columns
                </button>}
              </div>
            </div>
          </details>
        )
      })}
    </div>
  )
}

function BlockList({ blocks, setBlocks, types }) {
  return (
    <div className="card-block-list">
      {blocks.map((block, index) => {
        const update = (patch) => setBlocks((currentBlocks) => currentBlocks.map((current) => current.id === block.id
          ? { ...current, ...(typeof patch === 'function' ? patch(current) : patch) }
          : current))
        const children = block.kind === 'group'
        return (
          <details className="card-edit-block" key={block.id} open={index === 0 || !children}>
            <summary>{block.label || labels[block.kind]}</summary>
            <div className="card-block-body">
              <div className="card-block-heading">
                <label className="st-field">
                  <span className="st-label">Label</span>
                  <input className="st-input" value={block.label} onChange={(event) => update({ label: event.target.value })} />
                </label>
                <MoveControls title={block.label} move={(offset) => setBlocks((current) => reordered(current, current.findIndex(({ id }) => id === block.id), offset))}
                  remove={() => setBlocks((current) => current.filter(({ id }) => id !== block.id))}
                  first={index === 0} last={index === blocks.length - 1} />
              </div>
              {children && <div {...dropHandlers(types, (kind) => update({ children: [...block.children, makeBlock(kind)] }))}>
                <FieldSelect label="Add to group" types={types}
                  onSelect={(kind) => update({ children: [...block.children, makeBlock(kind)] })} />
                <BlockList blocks={block.children} setBlocks={(next) => update((current) => ({ children: next(current.children) }))} types={types} />
              </div>}
              {block.kind === 'election' && <ElectionEditor block={block} update={update} />}
              {!children && block.kind !== 'election' && <CardFields kind={block.kind} value={block.value}
                onChange={(value) => update((current) => ({ value: typeof value === 'function' ? value(current.value) : value }))} />}
            </div>
          </details>
        )
      })}
    </div>
  )
}

export default function CardBuilder({ kind }) {
  const { projectId } = useParams()
  const [draft, setDraft, persistence] = useDraft(`card-${kind}`, () => starter(kind), { projectId, kind })
  if (!draft) return <ProjectLoading error={persistence.error} />
  const title = kind === 'biography' ? 'Biography' : 'Election'
  const types = kind === 'biography' ? standardTypes : electionTypes
  const append = (block) => setDraft((current) => ({ ...current, blocks: [...current.blocks, block] }))
  const editor = (
    <div className="card-editor">
      <div className="card-title-row">
        <label className="st-field">
          <span className="st-label">Infobox title</span>
          <input className="st-input" value={draft.title} placeholder="Enter a title"
            onChange={(event) => {
              const title = event.target.value
              setDraft((current) => ({ ...current, title }))
            }} />
        </label>
        {(draft.title || draft.blocks.length > 0) && (
          <button type="button" className="st-btn st-btn--secondary" onClick={() => {
            if (window.confirm('Clear this infobox?')) setDraft({ title: '', blocks: [] })
          }}>Clear infobox</button>
        )}
      </div>
      <Palette kind={kind} onAdd={(type) => append(makeBlock(type))} onTemplate={append} />
      <details className="card-format">
        <summary>Text formatting</summary>
        <p><code>*link*</code>, <code>{"'''bold'''"}</code>, <code>{"''italic''"}</code>, <code>{'^{superscript}'}</code>,
          {' '}<code>{'{{increase}}'}</code>, <code>{'{{decrease}}'}</code>, <code>{'{{color | #244c85 | text}}'}</code> and <code>--</code>.</p>
      </details>
      <section aria-label="Infobox fields" className="card-drop-zone"
        {...dropHandlers([...types, 'group', ...(kind === 'election' ? ['election'] : [])], (type) => append(makeBlock(type)))}>
        {!draft.blocks.length && <p className="card-empty-state">Choose a template or add a field.</p>}
        <BlockList blocks={draft.blocks} setBlocks={(update) => setDraft((current) => ({ ...current, blocks: update(current.blocks) }))} types={types} />
      </section>
    </div>
  )
  return <Workspace title={title} exportName={draft.title || title} editor={editor}
    projectActions={<ProjectActions kind={kind} document={draft} draft={persistence} />}
    preview={<CardPreview draft={draft} kind={kind} />} />
}
