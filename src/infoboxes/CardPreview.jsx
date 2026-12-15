import { Fragment } from 'react'
import RichText from '../studio/RichText.jsx'

function printableDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value + 'T12:00:00Z')
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('it-IT', { dateStyle: 'long', timeZone: 'UTC' })
}

function safeLink(value) {
  try {
    const url = new URL(value)
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}

function Cell({ kind, value }) {
  if (value == null) return null
  switch (kind) {
    case 'image': case 'thumb': case 'inline':
      return (value.src || (value.showCaption && value.caption)) && (
        <figure className={`encyclopedia-figure encyclopedia-figure-${kind}`}>
          {value.src && <img src={value.src} alt={value.alt || ''} />}
          {value.showCaption && value.caption && <figcaption><RichText value={value.caption} /></figcaption>}
        </figure>
      )
    case 'link': {
      const href = safeLink(value.url)
      return href ? <a href={href} target="_blank" rel="noreferrer"><RichText value={value.text || value.url} /></a>
        : <RichText value={value.text} />
    }
    case 'list': case 'tree':
      return (
        <ul className="encyclopedia-list">
          {value.filter(({ text }) => text).map(({ id, text, level }) => (
            <li key={id} style={{ marginInlineStart: kind === 'tree' ? (level || 0) * 13 + 'px' : '0' }}>
              <RichText value={text} />
            </li>
          ))}
        </ul>
      )
    case 'date':
      return <time dateTime={value}><RichText value={printableDate(value)} /></time>
    case 'color':
      return <div className="encyclopedia-color" style={{ backgroundColor: value }} />
    case 'divider':
      return <hr />
    case 'navigation': case 'beforeAfter':
      return (
        <div className="encyclopedia-navigation">
          <span>{kind === 'navigation' && value.before && '← '}<RichText value={value.before} /></span>
          {kind === 'navigation' && <strong><RichText value={value.current} /></strong>}
          <span><RichText value={value.after} />{kind === 'navigation' && value.after && ' →'}</span>
        </div>
      )
    default:
      return <RichText value={value} />
  }
}

function ElectoralTable({ block }) {
  const { columns, rows } = block
  if (!rows.length) return null
  const byPage = columns.length === 4 ? 2 : 3
  const groups = Array.from({ length: Math.ceil(columns.length / byPage) },
    (_, index) => columns.slice(index * byPage, (index + 1) * byPage))
  return (
    <tr>
      <td colSpan="2" className="encyclopedia-election-cell">
        {groups.map((group, index) => (
          <table key={group[0].id} className="encyclopedia-comparison">
            <tbody>
              {rows.filter((row) => row.mode === 'wide' ? index === 0 : true).map((row) => (
                <tr key={row.id}>
                  <th scope="row"><RichText value={row.label} /></th>
                  {row.mode === 'wide'
                    ? <td colSpan={group.length}><Cell kind={row.kind} value={row.wideValue} /></td>
                    : group.map(({ id }) => <td key={id}><Cell kind={row.kind} value={row.cells[id]} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </td>
    </tr>
  )
}

function Rows({ blocks }) {
  return blocks.map((block) => {
    const { id, kind, value, label } = block
    if (kind === 'group') return <Fragment key={id}><Rows blocks={block.children} /></Fragment>
    if (kind === 'election') return <ElectoralTable key={id} block={block} />
    if (kind === 'band') {
      return value && <tr key={id}><th colSpan="2" className="encyclopedia-band"><Cell kind={kind} value={value} /></th></tr>
    }
    if (['text', 'date', 'link', 'list', 'tree'].includes(kind)) {
      return <tr key={id}><th scope="row"><RichText value={label} /></th><td><Cell kind={kind} value={value} /></td></tr>
    }
    return <tr key={id}><td colSpan="2" className="encyclopedia-wide"><Cell kind={kind} value={value} /></td></tr>
  })
}

export default function CardPreview({ draft, kind }) {
  return (
    <table className={`encyclopedia-card encyclopedia-${kind}`}>
      <tbody>
        {draft.title && <tr><th colSpan="2" className="encyclopedia-title"><RichText value={draft.title} /></th></tr>}
        <Rows blocks={draft.blocks} />
      </tbody>
    </table>
  )
}
