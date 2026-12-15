import { useId, useState } from 'react'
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
        <summary>Modelli</summary>
        <div className="card-options">
          {templates.map(({ title, make }) => <button key={title} type="button" className="st-btn st-btn--secondary"
            onClick={() => onTemplate(make())}>+ {title}</button>)}
        </div>
      </details>
      <details open>
        <summary>Aggiungi campi</summary>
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
        <option value="">Scegli un tipo di campo</option>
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
  const editRow = (id, patch) => update({ rows: rows.map((row) => row.id === id ? { ...row, ...patch } : row) })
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
          <span className="st-label">Colonna da modificare</span>
          <select className="st-input" value={active} onChange={(event) => setSelected(event.target.value)}>
            {columns.map(({ id }, index) => <option key={id} value={id}>Colonna {index + 1} di {columns.length}</option>)}
          </select>
        </label>
        <button type="button" className="st-btn st-btn--secondary" disabled={columns.length >= 12} onClick={addColumn}>Aggiungi colonna</button>
        <button type="button" className="st-btn st-btn--secondary" disabled={columns.length < 2} onClick={removeColumn}>Rimuovi colonna</button>
      </div>
      <FieldSelect label="Aggiungi riga" types={types} onSelect={addRow} />
      {rows.map((row, index) => {
        const value = row.mode === 'wide' ? row.wideValue : row.cells[active] ?? initialValue(row.kind)
        return (
          <details className="card-electoral-row" key={row.id}>
            <summary>{row.label || labels[row.kind]}{row.mode === 'wide' && <small>Tutta larghezza</small>}</summary>
            <div className="card-electoral-row-body">
              <div className="card-block-heading">
                <label className="st-field">
                  <span className="st-label">Etichetta riga</span>
                  <input className="st-input" value={row.label} onChange={(event) => editRow(row.id, { label: event.target.value })} />
                </label>
                <MoveControls title={row.label} first={!index} last={index === rows.length - 1}
                  move={(offset) => update({ rows: reordered(rows, index, offset) })}
                  remove={() => update({ rows: rows.filter(({ id }) => id !== row.id) })} />
              </div>
              <CardFields kind={row.kind} value={value}
                onChange={(next) => editRow(row.id, row.mode === 'wide' ? { wideValue: next } : { cells: { ...row.cells, [active]: next } })} />
              <div className="card-options">
                <button type="button" className="st-btn st-btn--secondary" onClick={() => changeRowMode(row)}>
                  {row.mode === 'wide' ? 'Distribuisci nelle colonne' : 'Mostra a tutta larghezza'}
                </button>
                {row.mode !== 'wide' && columns.length > 1 && <button type="button" className="st-btn st-btn--secondary"
                  onClick={() => editRow(row.id, { cells: Object.fromEntries(columns.map(({ id }) => [id, value])) })}>
                  Copia il valore nelle altre colonne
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
        const update = (patch) => setBlocks(blocks.map((current) => current.id === block.id ? { ...current, ...patch } : current))
        const children = block.kind === 'group'
        return (
          <details className="card-edit-block" key={block.id} open={index === 0 || !children}>
            <summary>{block.label || labels[block.kind]}</summary>
            <div className="card-block-body">
              <div className="card-block-heading">
                <label className="st-field">
                  <span className="st-label">Etichetta</span>
                  <input className="st-input" value={block.label} onChange={(event) => update({ label: event.target.value })} />
                </label>
                <MoveControls title={block.label} move={(offset) => setBlocks(reordered(blocks, index, offset))}
                  remove={() => setBlocks(blocks.filter(({ id }) => id !== block.id))}
                  first={index === 0} last={index === blocks.length - 1} />
              </div>
              {children && <div {...dropHandlers(types, (kind) => update({ children: [...block.children, makeBlock(kind)] }))}>
                <FieldSelect label="Aggiungi al gruppo" types={types}
                  onSelect={(kind) => update({ children: [...block.children, makeBlock(kind)] })} />
                <BlockList blocks={block.children} setBlocks={(children) => update({ children })} types={types} />
              </div>}
              {block.kind === 'election' && <ElectionEditor block={block} update={update} />}
              {!children && block.kind !== 'election' && <CardFields kind={block.kind} value={block.value}
                onChange={(value) => update({ value })} />}
            </div>
          </details>
        )
      })}
    </div>
  )
}

export default function CardBuilder({ kind }) {
  const [draft, setDraft] = useDraft(`card-${kind}`, () => starter(kind))
  const title = kind === 'biography' ? 'Biografia' : 'Elezione'
  const types = kind === 'biography' ? standardTypes : electionTypes
  const append = (block) => setDraft((current) => ({ ...current, blocks: [...current.blocks, block] }))
  const editor = (
    <div className="card-editor">
      <div className="card-title-row">
        <label className="st-field">
          <span className="st-label">Titolo della scheda</span>
          <input className="st-input" value={draft.title} placeholder="Inserisci il titolo"
            onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
        </label>
        {(draft.title || draft.blocks.length > 0) && (
          <button type="button" className="st-btn st-btn--secondary" onClick={() => {
            if (window.confirm('Vuoi svuotare questa scheda?')) setDraft({ title: '', blocks: [] })
          }}>Svuota scheda</button>
        )}
      </div>
      <Palette kind={kind} onAdd={(type) => append(makeBlock(type))} onTemplate={append} />
      <details className="card-format">
        <summary>Formattazione del testo</summary>
        <p><code>*collegamento*</code>, <code>{"'''grassetto'''"}</code>, <code>{"''corsivo''"}</code>, <code>{'^{apice}'}</code>,
          {' '}<code>{'{{increase}}'}</code>, <code>{'{{decrease}}'}</code>, <code>{'{{color | #244c85 | testo}}'}</code> e <code>--</code>.</p>
      </details>
      <section aria-label="Campi della scheda" className="card-drop-zone"
        {...dropHandlers([...types, 'group', ...(kind === 'election' ? ['election'] : [])], (type) => append(makeBlock(type)))}>
        {!draft.blocks.length && <p className="card-empty-state">Scegli un modello o aggiungi un campo.</p>}
        <BlockList blocks={draft.blocks} setBlocks={(blocks) => setDraft({ ...draft, blocks })} types={types} />
      </section>
    </div>
  )
  return <Workspace title={title} exportName={draft.title || title} editor={editor} preview={<CardPreview draft={draft} kind={kind} />} />
}
