import { electionTypes, standardTypes } from '../infoboxes/cardModel.js'
import { detailSections, sideSections, supportSections } from '../infoboxes/battle/battleModel.js'
import { projectKinds } from './projectRoutes.js'

const format = 'infobox-studio-draft'
const text = (value) => typeof value === 'string'
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const optional = (value, check) => value === undefined || check(value)
const items = (value, check) => Array.isArray(value) && value.every(check)
const textFields = (value, fields) => object(value) && fields.every((key) => optional(value[key], text))
const rowTypes = ['text', 'date', 'link', 'image', 'thumb', 'inline', 'color', 'full', 'divider']

function imageSource(value) {
  if (!text(value)) return false
  if (/^data:image\/[\w.+-]+[;,]/i.test(value)) return true
  try {
    return ['https:', 'http:'].includes(new URL(value, 'https://infobox-studio.vercel.app').protocol)
  } catch {
    return false
  }
}

function fieldValue(kind, value) {
  switch (kind) {
    case 'image': case 'thumb': case 'inline':
      return textFields(value, ['alt', 'caption']) && optional(value.src, imageSource)
    case 'link':
      return textFields(value, ['text', 'url'])
    case 'navigation': case 'beforeAfter':
      return textFields(value, ['before', 'current', 'after'])
    case 'list': case 'tree':
      return items(value, (item) => object(item) && text(item.id) && text(item.text) && optional(item.level, Number.isFinite))
    default:
      return text(value)
  }
}

function comparison(block) {
  return items(block.columns, (column) => object(column) && text(column.id)) &&
    block.columns.length > 0 && items(block.rows, (row) =>
      object(row) && text(row.id) && text(row.label) && rowTypes.includes(row.kind) &&
      object(row.cells) && block.columns.every(({ id }) =>
        !Object.hasOwn(row.cells, id) || fieldValue(row.kind, row.cells[id])) &&
      (row.mode === 'cells' || (row.mode === 'wide' && fieldValue(row.kind, row.wideValue))))
}

function cardBlocks(blocks, kind, depth = 0) {
  const types = kind === 'biography' ? standardTypes : electionTypes
  return depth <= 12 && items(blocks, (block) => {
    if (!object(block) || !text(block.id) || !text(block.label)) return false
    if (block.kind === 'group') return cardBlocks(block.children, kind, depth + 1)
    if (block.kind === 'election') return kind === 'election' && comparison(block)
    return types.includes(block.kind) && fieldValue(block.kind, block.value)
  })
}

const battleEntries = (value) => items(value, (entry) =>
  textFields(entry, ['format', 'status']) && text(entry.id) && text(entry.text) &&
  optional(entry.indent, Number.isFinite) && optional(entry.flag, imageSource) &&
  optional(entry.flagHeight, (height) => Number.isFinite(height) || text(height)))

function validBattle(battle) {
  return textFields(battle, ['subtitle', 'caption', 'summary']) &&
    optional(battle.image, imageSource) &&
    object(battle.details) && detailSections.every(({ key }) => optional(battle.details[key], battleEntries)) &&
    items(battle.sides, (side) => object(side) &&
      [...sideSections, ...supportSections].every(({ key }) => optional(side[key], battleEntries))) &&
    battle.sides.length >= 2 && battle.sides.length <= 3 &&
    optional(battle.lossesSummary, battleEntries) && optional(battle.lossesTotal, battleEntries) &&
    optional(battle.headings, (headings) => object(headings) && Object.values(headings).every(text)) &&
    textFields(battle.map, ['caption']) && optional(battle.map.src, imageSource) &&
    optional(battle.map.x, Number.isFinite) && optional(battle.map.y, Number.isFinite)
}

export function readDraftBackup(source) {
  const backup = JSON.parse(source)
  if (backup?.format !== format || backup.version !== 1 || !Object.hasOwn(projectKinds, backup.kind)) {
    throw new Error('Unrecognized Infobox Studio backup.')
  }
  const { kind, document } = backup
  if (!isDraftDocument(kind, document)) {
    throw new Error('The backup contains an invalid infobox.')
  }
  return { kind, document }
}

export function isDraftDocument(kind, document) {
  return Object.hasOwn(projectKinds, kind) && object(document) && text(document.title) &&
    (kind === 'battle' ? validBattle(document) : cardBlocks(document.blocks, kind))
}

export function downloadDraftBackup({ kind, value }) {
  const artifact = new Blob([JSON.stringify({ format, version: 1, kind, document: value })], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(artifact)
  const link = document.createElement('a')
  const name = value.title.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 100)
  link.href = url
  link.download = `${name || kind}.infobox.json`
  link.target = '_blank'
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
