import { Fragment } from 'react'
import { formattedText } from '../../studio/RichText.jsx'
import { detailSections, leaderStatuses, sideSections } from './battleModel.js'
import './battle-preview.css'

const formats = {
  bold: { fontWeight: 700 },
  italic: { fontStyle: 'italic' },
  boldItalic: { fontWeight: 700, fontStyle: 'italic' },
}

const visibleEntry = ({ text, flag, indent }) => text || flag || indent === 3

function EntryList({ items }) {
  return items.filter(visibleEntry).map((entry) => {
    if (entry.indent === 3) return <hr key={entry.id} className="battle-entry-rule" />
    const status = leaderStatuses.find(({ id }) => id === entry.status)
    return (
      <div key={entry.id} className={`battle-entry battle-indent-${entry.indent}`} style={formats[entry.format]}>
        {(entry.indent === 1 || entry.indent === 2) && <span aria-hidden="true">• </span>}
        {entry.flag && <img className="battle-flag" src={entry.flag} alt="" style={{ height: Math.max(1, Math.min(60, Number(entry.flagHeight) || 14)) }} />}
        {formattedText(entry.text)}
        {status?.mark && <sup className="battle-status" title={status.label}>{status.mark}</sup>}
      </div>
    )
  })
}

const clamp = (value) => Math.max(0, Math.min(100, Math.round(value)))

function BattleMap({ map, onMarkerMove }) {
  const moveMarker = (event) => {
    const rect = event.currentTarget.parentElement.getBoundingClientRect()
    onMarkerMove({
      x: clamp((event.clientX - rect.left) / rect.width * 100),
      y: clamp((event.clientY - rect.top) / rect.height * 100),
    })
  }
  const moveWithKeys = (event) => {
    const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    const size = event.shiftKey ? 5 : 1
    onMarkerMove({ x: clamp(map.x + step[0] * size), y: clamp(map.y + step[1] * size) })
  }
  return (
    <figure className="battle-figure">
      {map.src && <div className="battle-map">
        <img src={map.src} alt="Mappa della battaglia" />
        {map.marker && <button type="button" className="battle-marker" aria-label="Posizione sulla mappa. Usa i tasti freccia per spostare il punto."
          style={{ left: `${map.x}%`, top: `${map.y}%` }}
          onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) moveMarker(event)
          }}
          onKeyDown={moveWithKeys}
        />}
      </div>}
      {map.caption && <figcaption>{formattedText(map.caption)}</figcaption>}
    </figure>
  )
}

export default function BattlePreview({ battle, onMarkerMove }) {
  const sides = battle.sides.slice(0, battle.third ? 3 : 2)
  const columns = sides.length * 2
  const enabled = { units: battle.units, territorial: battle.territory, civilian: battle.civilian }
  const visible = ({ key }) => enabled[key] !== false
  return (
    <table className={`battle-infobox ${battle.third ? 'battle-three-columns' : ''}`}>
      <tbody>
        {battle.title && <tr><th colSpan={columns} className="battle-title">{formattedText(battle.title)}</th></tr>}
        {battle.subtitle && <tr><td colSpan={columns} className="battle-subtitle">{formattedText(battle.subtitle)}</td></tr>}
        {(battle.image || battle.caption) && <tr><td colSpan={columns}>
          <figure className="battle-figure">
            {battle.image && <img src={battle.image} alt="Immagine della battaglia" />}
            {battle.caption && <figcaption>{formattedText(battle.caption)}</figcaption>}
          </figure>
        </td></tr>}
        {detailSections.filter(visible).filter(({ key }) => key !== 'civilian').map(({ key }) => (
          battle.details[key].some(visibleEntry) && <tr key={key} className="battle-detail">
            {battle.headings[key] && <th scope="row">{formattedText(battle.headings[key])}</th>}
            <td colSpan={battle.headings[key] ? columns - 1 : columns}><EntryList items={battle.details[key]} /></td>
          </tr>
        ))}
        {battle.summary && <tr><td colSpan={columns} className="battle-summary">{formattedText(battle.summary)}</td></tr>}
        {sideSections.filter(visible).map(({ key }) => (
          sides.some((side) => side[key].some(visibleEntry)) && <Fragment key={key}>
            {battle.headings[key] && <tr><th colSpan={columns} className="battle-band">{formattedText(battle.headings[key])}</th></tr>}
            <tr>{sides.map((side, index) => <td key={index} colSpan={2} className="battle-side"><EntryList items={side[key]} /></td>)}</tr>
          </Fragment>
        ))}
        {battle.civilian && battle.details.civilian.some(visibleEntry) && <>
          {battle.headings.civilian && <tr><th colSpan={columns} className="battle-band">{formattedText(battle.headings.civilian)}</th></tr>}
          <tr><td colSpan={columns}><EntryList items={battle.details.civilian} /></td></tr>
        </>}
        {battle.map.visible && (battle.map.src || battle.map.caption) && <tr><td colSpan={columns}>
          <BattleMap map={battle.map} onMarkerMove={onMarkerMove} />
        </td></tr>}
      </tbody>
    </table>
  )
}
