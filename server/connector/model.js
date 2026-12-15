import { createBattle, createEntry } from '../../src/infoboxes/battle/battleModel.js'
import { makeBlock, makeColumn, makeRow } from '../../src/infoboxes/cardModel.js'
import createId from '../../src/infoboxes/helpers/createId.js'

function editorValue(type, value) {
  if (value == null) return undefined
  if (['image', 'thumb', 'inline'].includes(type)) {
    return { alt: '', caption: '', ...value, showCaption: Boolean(value.caption) }
  }
  if (['navigation', 'beforeAfter'].includes(type)) return { before: '', current: '', after: '', ...value }
  if (['list', 'tree'].includes(type)) return value.map((item) => ({ level: 0, ...item, id: createId() }))
  return value
}

const editorEntries = (items) => items.map((item) => typeof item === 'string'
  ? createEntry(item)
  : createEntry(item.text, item))

function battleDraft(input) {
  const { kind, details, sides, headings, map, lossesSummary, lossesTotal, ...fields } = input
  const battle = { ...createBattle(), ...fields }
  for (const [key, items] of Object.entries(details ?? {})) {
    battle.details[key] = editorEntries(items)
  }
  sides?.forEach((side, index) => {
    for (const [key, items] of Object.entries(side)) {
      battle.sides[index][key] = editorEntries(items)
    }
  })
  battle.units = battle.sides.some((side) => side.units.length > 0)
  battle.territory = battle.details.territorial.length > 0
  battle.civilian = battle.details.civilian.length > 0
  battle.third = sides?.length === 3
  battle.headings = { ...battle.headings, ...headings }
  if (lossesSummary) {
    battle.lossesSummary = editorEntries(lossesSummary)
    battle.lossesLayout = input.lossesLayout ?? 'single'
  }
  if (lossesTotal) battle.lossesTotal = editorEntries(lossesTotal)
  if (map) {
    battle.map = { ...battle.map, src: map.src, caption: map.caption ?? '', visible: true, marker: Boolean(map.marker), ...map.marker }
  }
  return { kind, document: battle }
}

function electionBlock({ columns: count, rows }) {
  const columns = Array.from({ length: count }, makeColumn)
  return makeBlock('election', {
    label: 'Results', columns,
    rows: rows.map(({ type, label, cells, value }) => {
      const row = makeRow(type, columns, label, cells?.map((cell) => cell === null && type === 'color' ? 'transparent' : editorValue(type, cell)))
      return type === 'full' ? { ...row, mode: 'wide', wideValue: value } : row
    }),
  })
}

export function toEditorDraft(input) {
  if (input.kind === 'battle') return battleDraft(input)
  const { kind, title, fields, comparison } = input
  const blocks = (fields ?? []).map(({ type, label, value }) => makeBlock(type, {
    ...(label === undefined ? {} : { label }),
    ...(value === undefined ? {} : { value: editorValue(type, value) }),
  }))
  if (comparison) blocks.push(electionBlock(comparison))
  return { kind, document: { title, blocks } }
}
