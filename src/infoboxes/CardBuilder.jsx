import { useId, useState } from 'react'
import { useParams } from 'react-router-dom'
import { IconChevronDown, IconPlus, IconReset, IconTrash } from '../studio/Icons.jsx'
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

function summarizeCell(kind, value) {
  if (value == null) return ''
  if (kind === 'color') return value
  if (kind === 'image' || kind === 'thumb' || kind === 'inline') {
    if (!value.src) return 'No image'
    return value.alt || (value.src.startsWith('data:') ? 'Uploaded image' : 'Image set')
  }
  if (kind === 'link') return value.text || value.url || ''
  if (kind === 'divider') return 'Horizontal rule'
  const text = String(value).replace(/\s+/g, ' ').trim()
  return text.length > 36 ? `${text.slice(0, 35)}…` : text
}

function AddFieldSelect({ label, placeholder = 'Add field…', types, onSelect, compact = false }) {
  const id = useId()
  return (
    <div className="card-inline-picker">
      <label className="studio-sr-only" htmlFor={id}>{label}</label>
      <select
        id={id}
        className={`st-select${compact ? ' st-select--compact' : ''}`}
        value=""
        onChange={(event) => {
          if (event.target.value) onSelect(event.target.value)
        }}
      >
        <option value="">{placeholder}</option>
        {types.map((kind) => <option key={kind} value={kind}>{labels[kind]}</option>)}
      </select>
    </div>
  )
}

function AddTemplateSelect({ templates, onTemplate }) {
  const id = useId()
  return (
    <div className="card-inline-picker">
      <label className="studio-sr-only" htmlFor={id}>Add template section</label>
      <select
        id={id}
        className="st-select st-select--compact"
        value=""
        onChange={(event) => {
          const index = Number(event.target.value)
          if (Number.isInteger(index) && templates[index]) {
            onTemplate(templates[index].make())
          }
        }}
      >
        <option value="">+ Add template…</option>
        {templates.map(({ title }, index) => (
          <option key={title} value={index}>{title}</option>
        ))}
      </select>
    </div>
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
      <div className="card-column-bar">
        <div className="st-segmented card-column-tabs" role="tablist" aria-label="Columns">
          {columns.map(({ id }, index) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active === id}
              className={`st-seg-btn${active === id ? ' is-active' : ''}`}
              onClick={() => setSelected(id)}
            >
              Column {index + 1}
            </button>
          ))}
        </div>
        <div className="card-column-actions">
          <button
            type="button"
            className="st-btn st-btn--secondary st-btn--compact"
            disabled={columns.length >= 12}
            onClick={addColumn}
          >
            <IconPlus size={13} />
            <span>Column</span>
          </button>
          {columns.length > 1 && (
            <button
              type="button"
              className="st-icon-btn st-icon-btn--danger"
              title={`Remove column ${activeIndex + 1}`}
              aria-label={`Remove column ${activeIndex + 1}`}
              onClick={removeColumn}
            >
              <IconTrash size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="card-election-rows">
        {rows.map((row, index) => {
          const value = row.mode === 'wide' ? row.wideValue : row.cells[active] ?? initialValue(row.kind)
          const preview = summarizeCell(row.kind, value)
          const rowTitle = row.label || labels[row.kind]
          return (
            <details className="card-electoral-row" key={row.id}>
              <summary className="card-electoral-summary">
                <span className="card-electoral-summary-main">
                  <IconChevronDown size={13} />
                  <span className="card-electoral-label">{rowTitle}</span>
                  {row.mode === 'wide' && <span className="card-row-note">Full width</span>}
                </span>
                <span className="card-electoral-preview">
                  {row.kind === 'color' && value && (
                    <span className="card-color-dot" style={{ backgroundColor: value }} aria-hidden="true" />
                  )}
                  <span>{preview || 'Empty'}</span>
                </span>
              </summary>
              <div className="card-electoral-row-body">
                <div className="card-block-heading">
                  <label className="st-field">
                    <span className="st-label">Row label</span>
                    <input
                      className="st-input st-input--compact"
                      value={row.label}
                      placeholder={labels[row.kind]}
                      onChange={(event) => editRow(row.id, { label: event.target.value })}
                    />
                  </label>
                  <MoveControls
                    title={rowTitle}
                    first={!index}
                    last={index === rows.length - 1}
                    move={(offset) => update({ rows: reordered(rows, index, offset) })}
                    remove={() => update({ rows: rows.filter(({ id }) => id !== row.id) })}
                  />
                </div>
                <CardFields
                  kind={row.kind}
                  value={value}
                  label={row.mode === 'wide' ? 'Full-width value' : `Column ${activeIndex + 1} value`}
                  onChange={(next) => editRow(row.id, (current, currentCols) => {
                    if (row.mode !== current.mode) return {}
                    if (row.mode === 'wide') {
                      return { wideValue: typeof next === 'function' ? next(current.wideValue) : next }
                    }
                    if (!currentCols.some(({ id }) => id === active)) return {}
                    const previous = current.cells[active] ?? initialValue(current.kind)
                    const nextVal = typeof next === 'function' ? next(previous) : next
                    return { cells: { ...current.cells, [active]: nextVal } }
                  })}
                />
                <div className="card-row-footer">
                  <button type="button" className="st-btn st-btn--ghost st-btn--compact" onClick={() => changeRowMode(row)}>
                    {row.mode === 'wide' ? 'Split across columns' : 'Make full width'}
                  </button>
                  {row.mode !== 'wide' && columns.length > 1 && (
                    <button
                      type="button"
                      className="st-btn st-btn--ghost st-btn--compact"
                      onClick={() => editRow(row.id, { cells: Object.fromEntries(columns.map(({ id }) => [id, value])) })}
                    >
                      Copy to all columns
                    </button>
                  )}
                </div>
              </div>
            </details>
          )
        })}
      </div>

      <div className="card-election-add-row">
        <AddFieldSelect label="Add row to election table" placeholder="+ Add row…" types={types} onSelect={addRow} compact />
      </div>
    </div>
  )
}

function BlockRow({ block, index, total, types, update, move, remove }) {
  const isGroup = block.kind === 'group'
  const isElection = block.kind === 'election'
  const isSimpleLabelled = block.kind === 'text' || block.kind === 'date'
  const isBand = block.kind === 'band'
  const isDivider = block.kind === 'divider'
  const isFull = block.kind === 'full'
  const isColor = block.kind === 'color'

  if (isDivider) {
    return (
      <div className="card-row-item card-row-item--divider">
        <span className="card-divider-label">Horizontal divider</span>
        <span className="card-divider-line" aria-hidden="true" />
        <MoveControls title="Divider" first={index === 0} last={index === total - 1} move={move} remove={remove} />
      </div>
    )
  }

  if (isBand) {
    return (
      <div className="card-row-item card-row-item--band">
        <span className="card-kind-tag">Heading</span>
        <input
          type="text"
          className="st-input st-input--compact card-band-input"
          aria-label="Section heading text"
          placeholder="Section heading"
          value={block.value ?? ''}
          onChange={(event) => update({ value: event.target.value, label: event.target.value || labels.band })}
        />
        <MoveControls title={block.value || 'Section heading'} first={index === 0} last={index === total - 1} move={move} remove={remove} />
      </div>
    )
  }

  if (isSimpleLabelled) {
    const isMulti = typeof block.value === 'string' && block.value.includes('\n')
    return (
      <div className="card-row-item card-row-item--inline">
        <div className="card-inline-pair">
          <input
            type="text"
            className="st-input st-input--compact card-inline-label-input"
            aria-label="Field label"
            placeholder="Label"
            value={block.label ?? ''}
            onChange={(event) => update({ label: event.target.value })}
          />
          {block.kind === 'date' ? (
            <input
              type="date"
              className="st-input st-input--compact card-inline-value-input"
              aria-label={block.label || 'Date value'}
              value={block.value ?? ''}
              onChange={(event) => update({ value: event.target.value })}
            />
          ) : isMulti ? (
            <textarea
              rows={2}
              className="st-textarea card-textarea--compact card-inline-value-input"
              aria-label={block.label || 'Value'}
              placeholder="Value"
              value={block.value ?? ''}
              onChange={(event) => update({ value: event.target.value })}
            />
          ) : (
            <input
              type="text"
              className="st-input st-input--compact card-inline-value-input"
              aria-label={block.label || 'Value'}
              placeholder="Value"
              value={block.value ?? ''}
              onChange={(event) => update({ value: event.target.value })}
            />
          )}
        </div>
        <MoveControls title={block.label || labels[block.kind]} first={index === 0} last={index === total - 1} move={move} remove={remove} />
      </div>
    )
  }

  if (isFull) {
    return (
      <div className="card-row-item card-row-item--block">
        <div className="card-block-head">
          <span className="card-block-kind-title">Full-width text</span>
          <MoveControls title="Full-width text" first={index === 0} last={index === total - 1} move={move} remove={remove} />
        </div>
        <textarea
          rows={2}
          className="st-textarea"
          aria-label="Full-width text"
          placeholder="Text displayed across the full width of the infobox"
          value={block.value ?? ''}
          onChange={(event) => update({ value: event.target.value })}
        />
      </div>
    )
  }

  if (isColor) {
    return (
      <div className="card-row-item card-row-item--inline">
        <div className="card-inline-pair card-inline-pair--color">
          <span className="card-kind-tag">Colour bar</span>
          <CardFields kind="color" label="" value={block.value} onChange={(value) => update({ value })} />
        </div>
        <MoveControls title="Colour" first={index === 0} last={index === total - 1} move={move} remove={remove} />
      </div>
    )
  }

  if (isGroup) {
    return (
      <details className="card-section-block" open>
        <summary className="card-section-summary">
          <span className="card-section-summary-left">
            <IconChevronDown size={14} />
            <span className="card-section-title">{block.label || 'Group'}</span>
            <span className="st-count">{block.children.length}</span>
          </span>
        </summary>
        <div
          className="card-group-body"
          {...dropHandlers(types, (kind) => update({ children: [...block.children, makeBlock(kind)] }))}
        >
          <div className="card-group-toolbar">
            <label className="st-inline-field card-group-name-wrap">
              <span className="st-inline-label">Group</span>
              <input
                type="text"
                className="st-input st-input--compact card-group-name-input"
                placeholder="Group name"
                value={block.label ?? ''}
                onChange={(event) => update({ label: event.target.value })}
              />
            </label>
            <MoveControls title={block.label || 'Group'} first={index === 0} last={index === total - 1} move={move} remove={remove} />
          </div>
          <BlockList
            blocks={block.children}
            setBlocks={(next) => update((current) => ({ children: next(current.children) }))}
            types={types}
          />
          <div className="card-group-footer">
            <AddFieldSelect
              label={`Add field to ${block.label || 'group'}`}
              placeholder="+ Add field to group…"
              types={types}
              onSelect={(kind) => update({ children: [...block.children, makeBlock(kind)] })}
              compact
            />
          </div>
        </div>
      </details>
    )
  }

  if (isElection) {
    return (
      <details className="card-section-block" open>
        <summary className="card-section-summary">
          <span className="card-section-summary-left">
            <IconChevronDown size={14} />
            <span className="card-section-title">{block.label || 'Election table'}</span>
            <span className="st-count">{block.columns.length} columns, {block.rows.length} rows</span>
          </span>
        </summary>
        <div className="card-group-body">
          <div className="card-group-toolbar">
            <label className="st-inline-field card-group-name-wrap">
              <span className="st-inline-label">Table</span>
              <input
                type="text"
                className="st-input st-input--compact card-group-name-input"
                placeholder="Table name"
                value={block.label ?? ''}
                onChange={(event) => update({ label: event.target.value })}
              />
            </label>
            <MoveControls title={block.label || 'Election table'} first={index === 0} last={index === total - 1} move={move} remove={remove} />
          </div>
          <ElectionEditor block={block} update={update} />
        </div>
      </details>
    )
  }

  // Structured non-inline blocks: image, thumb, inline, link, list, tree, navigation, beforeAfter
  const showsLabelInPreview = ['link', 'list', 'tree'].includes(block.kind)
  return (
    <div className="card-row-item card-row-item--block">
      <div className="card-block-head">
        {showsLabelInPreview ? (
          <input
            type="text"
            className="st-input st-input--compact card-block-label-input"
            aria-label="Field label"
            placeholder={labels[block.kind]}
            value={block.label ?? ''}
            onChange={(event) => update({ label: event.target.value })}
          />
        ) : (
          <span className="card-block-kind-title">{labels[block.kind]}</span>
        )}
        <MoveControls title={block.label || labels[block.kind]} first={index === 0} last={index === total - 1} move={move} remove={remove} />
      </div>
      <CardFields
        kind={block.kind}
        value={block.value}
        onChange={(value) => update((current) => ({ value: typeof value === 'function' ? value(current.value) : value }))}
      />
    </div>
  )
}

function BlockList({ blocks, setBlocks, types }) {
  if (!blocks.length) return null
  return (
    <div className="card-block-list">
      {blocks.map((block, index) => (
        <BlockRow
          key={block.id}
          block={block}
          index={index}
          total={blocks.length}
          types={types}
          update={(patch) => setBlocks((currentBlocks) => currentBlocks.map((current) => current.id === block.id
            ? { ...current, ...(typeof patch === 'function' ? patch(current) : patch) }
            : current))}
          move={(offset) => setBlocks((current) => reordered(current, current.findIndex(({ id }) => id === block.id), offset))}
          remove={() => setBlocks((current) => current.filter(({ id }) => id !== block.id))}
        />
      ))}
    </div>
  )
}

export default function CardBuilder({ kind }) {
  const { projectId } = useParams()
  const [draft, setDraft, persistence] = useDraft(`card-${kind}`, () => starter(kind), { projectId, kind })
  if (!draft) return <ProjectLoading error={persistence.error} />

  const defaultTitle = kind === 'biography' ? 'Biography' : 'Election'
  const types = kind === 'biography' ? standardTypes : electionTypes
  const templates = kind === 'biography' ? biographyTemplates : electionTemplates
  const allAddableTypes = [...types, ...(kind === 'election' ? ['election'] : []), 'group']
  const append = (block) => setDraft((current) => ({ ...current, blocks: [...current.blocks, block] }))
  const isEmpty = !draft.title.trim() && draft.blocks.length === 0
  const hasTitle = Boolean(draft.title.trim())

  const editor = (
    <div className="card-editor">
      <div className="card-title-row">
        <label className="st-field">
          <span className="st-label">Infobox title</span>
          <input
            className="st-input"
            value={draft.title}
            placeholder={kind === 'biography' ? 'e.g. Ada Lovelace' : 'e.g. 2008 United States presidential election'}
            onChange={(event) => {
              const title = event.target.value
              setDraft((current) => ({ ...current, title }))
            }}
          />
        </label>
        {isEmpty ? (
          <button
            type="button"
            className="st-btn st-btn--secondary"
            onClick={() => setDraft(starter(kind))}
          >
            <IconReset size={14} />
            <span>Load example</span>
          </button>
        ) : (
          <button
            type="button"
            className="st-btn st-btn--ghost"
            onClick={() => {
              if (window.confirm('Clear all fields in this infobox?')) setDraft({ title: '', blocks: [] })
            }}
          >
            Clear
          </button>
        )}
      </div>

      <section
        aria-label="Infobox fields"
        className="card-fields-stage"
        {...dropHandlers(allAddableTypes, (type) => append(makeBlock(type)))}
      >
        {draft.blocks.length === 0 ? (
          <div className="card-empty-starter">
            <p className="card-empty-heading">Start building your {defaultTitle.toLowerCase()} infobox</p>
            <p className="card-empty-desc">
              Add a ready-made section below, pick an individual field, or load the full example above.
            </p>
            <div className="card-starter-templates">
              {templates.map(({ title, make }) => (
                <button
                  key={title}
                  type="button"
                  className="st-btn st-btn--secondary st-btn--compact"
                  onClick={() => append(make())}
                >
                  <IconPlus size={13} />
                  <span>{title}</span>
                </button>
              ))}
            </div>
            <div className="card-starter-field-row">
              <AddFieldSelect
                label="Add a field"
                placeholder="+ Add individual field…"
                types={allAddableTypes}
                onSelect={(type) => append(makeBlock(type))}
                compact
              />
            </div>
          </div>
        ) : (
          <>
            <div className="card-add-toolbar">
              <AddTemplateSelect templates={templates} onTemplate={append} />
              <AddFieldSelect
                label="Add a field"
                placeholder="+ Add field…"
                types={allAddableTypes}
                onSelect={(type) => append(makeBlock(type))}
                compact
              />
            </div>

            <BlockList
              blocks={draft.blocks}
              setBlocks={(update) => setDraft((current) => ({ ...current, blocks: update(current.blocks) }))}
              types={types}
            />
          </>
        )}
      </section>
    </div>
  )

  return (
    <Workspace
      title={hasTitle ? draft.title.trim() : defaultTitle}
      subtitle={hasTitle ? `${defaultTitle} infobox` : undefined}
      storageKey={kind}
      exportName={draft.title || defaultTitle}
      editor={editor}
      isEmpty={isEmpty}
      emptyHint={
        kind === 'biography'
          ? 'Enter a title, load the example, or add a biographical section on the left to see the live infobox.'
          : 'Enter a title, load the example, or add an election table on the left to see the live infobox.'
      }
      showCardSyntax
      projectActions={<ProjectActions kind={kind} draft={persistence} />}
      preview={<CardPreview draft={draft} kind={kind} />}
    />
  )
}
