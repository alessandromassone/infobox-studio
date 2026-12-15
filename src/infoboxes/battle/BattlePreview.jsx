import { Fragment } from 'react'
import { formattedText } from '../../studio/RichText.jsx'
import {
  detailSections,
  hasVisibleEntry,
  isUniformFlagsEnabled,
  leaderStatuses,
  resolveBattleHeadings,
  sideSections,
  supportSections,
} from './battleModel.js'
import './battle-preview.css'

const formats = {
  bold: { fontWeight: 700 },
  italic: { fontStyle: 'italic' },
  boldItalic: { fontWeight: 700, fontStyle: 'italic' },
}

function EntryList({ items = [], uniformFlags = true }) {
  return items.filter(hasVisibleEntry).map((entry) => {
    if (entry.indent === 3) return <hr key={entry.id} className="battle-entry-rule" />
    const status = leaderStatuses.find(({ id }) => id === entry.status)
    const indent = Number(entry.indent || 0)

    if (entry.flag && uniformFlags) {
      return (
        <div
          key={entry.id}
          className={`battle-entry battle-entry--uniform-flag battle-indent-${indent}`}
          style={formats[entry.format]}
        >
          {(indent === 1 || indent === 2) && (
            <span className="battle-bullet" aria-hidden="true">•</span>
          )}
          <span className="battle-flag-slot" aria-hidden="true">
            <img className="battle-flag battle-flag--uniform" src={entry.flag} alt="" />
          </span>
          <span className="battle-entry-content">
            {formattedText(entry.text)}
            {status?.mark && <sup className="battle-status" title={status.label}>{status.mark}</sup>}
          </span>
        </div>
      )
    }

    return (
      <div
        key={entry.id}
        className={`battle-entry battle-indent-${indent}`}
        style={formats[entry.format]}
      >
        {(indent === 1 || indent === 2) && <span aria-hidden="true">• </span>}
        {entry.flag && (
          <img
            className="battle-flag"
            src={entry.flag}
            alt=""
            style={{ height: Math.max(8, Math.min(60, Number(entry.flagHeight) || 14)) }}
          />
        )}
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
        <img src={map.src} alt="Battle map" />
        {map.marker && <button type="button" className="battle-marker" aria-label="Map marker position. Use arrow keys to move the marker."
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

function sideHasBelligerents(side) {
  return (side?.belligerents || []).some(hasVisibleEntry)
    || supportSections.some(({ key }) => (side?.[key] || []).some(hasVisibleEntry))
}

export default function BattlePreview({ battle, onMarkerMove }) {
  const sides = (battle.sides || []).slice(0, battle.third ? 3 : 2)
  const columns = Math.max(2, sides.length) * 2
  const headings = resolveBattleHeadings(battle.headings)
  const details = battle.details || {}
  const map = battle.map || {}
  const uniformFlags = isUniformFlagsEnabled(battle)
  const lossesLayout = battle.lossesLayout === 'single' ? 'single' : 'columns'
  const lossesSummary = Array.isArray(battle.lossesSummary) ? battle.lossesSummary : []
  const lossesTotal = Array.isArray(battle.lossesTotal) ? battle.lossesTotal : []

  const enabled = { units: battle.units, territorial: battle.territory, civilian: battle.civilian }
  const visible = ({ key }) => enabled[key] !== false

  return (
    <table className={`battle-infobox ${battle.third ? 'battle-three-columns' : ''}`}>
      <tbody>
        {battle.title && <tr><th colSpan={columns} className="battle-title">{formattedText(battle.title)}</th></tr>}
        {battle.subtitle && <tr><td colSpan={columns} className="battle-subtitle">{formattedText(battle.subtitle)}</td></tr>}
        {(battle.image || battle.caption) && <tr><td colSpan={columns}>
          <figure className="battle-figure">
            {battle.image && <img src={battle.image} alt="Battle image" />}
            {battle.caption && <figcaption>{formattedText(battle.caption)}</figcaption>}
          </figure>
        </td></tr>}
        {detailSections.filter(visible).filter(({ key }) => key !== 'civilian').map(({ key }) => (
          (details[key] || []).some(hasVisibleEntry) && <tr key={key} className="battle-detail">
            {headings[key] && <th scope="row">{formattedText(headings[key])}</th>}
            <td colSpan={headings[key] ? columns - 1 : columns}>
              <EntryList items={details[key]} uniformFlags={uniformFlags} />
            </td>
          </tr>
        ))}
        {battle.summary && <tr><td colSpan={columns} className="battle-summary">{formattedText(battle.summary)}</td></tr>}
        {sideSections.filter(visible).map(({ key }) => {
          if (key === 'belligerents') {
            if (!sides.some(sideHasBelligerents)) return null
            return (
              <Fragment key={key}>
                {headings[key] && <tr><th colSpan={columns} className="battle-band">{formattedText(headings[key])}</th></tr>}
                <tr>
                  {sides.map((side, index) => (
                    <td key={index} colSpan={2} className="battle-side">
                      <EntryList items={side?.belligerents || []} uniformFlags={uniformFlags} />
                      {supportSections.map(({ key: supportKey, label: defaultLabel }) => {
                        const supportItems = Array.isArray(side?.[supportKey]) ? side[supportKey] : []
                        if (!supportItems.some(hasVisibleEntry)) return null
                        const subLabel = headings[supportKey] !== undefined ? headings[supportKey] : defaultLabel
                        return (
                          <div key={supportKey} className="battle-support-group">
                            {subLabel && (
                              <div className="battle-support-label">{formattedText(subLabel)}</div>
                            )}
                            <EntryList items={supportItems} uniformFlags={uniformFlags} />
                          </div>
                        )
                      })}
                    </td>
                  ))}
                </tr>
              </Fragment>
            )
          }

          if (key === 'losses') {
            if (lossesLayout === 'single') {
              const fallbackSideLosses = sides.flatMap((side) => (Array.isArray(side?.losses) ? side.losses : []))
              const singleItems = lossesSummary.some(hasVisibleEntry) ? lossesSummary : fallbackSideLosses
              if (!singleItems.some(hasVisibleEntry)) return null
              return (
                <Fragment key={key}>
                  {headings.losses && <tr><th colSpan={columns} className="battle-band">{formattedText(headings.losses)}</th></tr>}
                  <tr>
                    <td colSpan={columns} className="battle-losses-single">
                      <EntryList items={singleItems} uniformFlags={uniformFlags} />
                    </td>
                  </tr>
                </Fragment>
              )
            }

            const hasSideLosses = sides.some((side) => (side?.losses || []).some(hasVisibleEntry))
            const hasLossesTotal = lossesTotal.some(hasVisibleEntry)
            if (!hasSideLosses && !hasLossesTotal) return null
            return (
              <Fragment key={key}>
                {headings.losses && <tr><th colSpan={columns} className="battle-band">{formattedText(headings.losses)}</th></tr>}
                {hasSideLosses && (
                  <tr>
                    {sides.map((side, index) => (
                      <td key={index} colSpan={2} className="battle-side">
                        <EntryList items={side?.losses || []} uniformFlags={uniformFlags} />
                      </td>
                    ))}
                  </tr>
                )}
                {hasLossesTotal && (
                  <tr>
                    <td
                      colSpan={columns}
                      className={`battle-losses-total${hasSideLosses ? ' has-columns-above' : ''}`}
                    >
                      <EntryList items={lossesTotal} uniformFlags={uniformFlags} />
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          }

          return sides.some((side) => (side?.[key] || []).some(hasVisibleEntry)) && (
            <Fragment key={key}>
              {headings[key] && <tr><th colSpan={columns} className="battle-band">{formattedText(headings[key])}</th></tr>}
              <tr>
                {sides.map((side, index) => (
                  <td key={index} colSpan={2} className="battle-side">
                    <EntryList items={side?.[key] || []} uniformFlags={uniformFlags} />
                  </td>
                ))}
              </tr>
            </Fragment>
          )
        })}
        {battle.civilian && (details.civilian || []).some(hasVisibleEntry) && <>
          {headings.civilian && <tr><th colSpan={columns} className="battle-band">{formattedText(headings.civilian)}</th></tr>}
          <tr><td colSpan={columns}><EntryList items={details.civilian} uniformFlags={uniformFlags} /></td></tr>
        </>}
        {map.visible && (map.src || map.caption) && <tr><td colSpan={columns}>
          <BattleMap map={map} onMarkerMove={onMarkerMove} />
        </td></tr>}
      </tbody>
    </table>
  )
}
