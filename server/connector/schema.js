import { z } from 'zod'
import { defaultBattleHeadings, leaderStatuses } from '../../src/infoboxes/battle/battleModel.js'

export const schemaVersion = 1
export const draftToken = /^[A-Za-z0-9_-]{43}$/
const title = z.string().trim().min(1).max(200)
const label = z.string().max(200)
const text = z.string().max(2400).describe('Source text. Use [[term]] to show simulated Wikipedia links.')
const httpsUrl = z.url({ protocol: /^https$/ }).max(2048).refine((value) => {
  const url = new URL(value)
  return !url.username && !url.password
}, 'Use an HTTPS URL without embedded credentials.')
const asset = z.union([z.string().regex(/^\/presets\/[a-zA-Z0-9_.-]+$/), httpsUrl])
  .describe('A direct HTTPS image URL provided by the source or user, or an Infobox Studio /presets/ image.')
const color = z.string().regex(/^#[0-9a-f]{6}$/i)
const image = z.strictObject({ src: asset, alt: label.optional(), caption: text.optional() })
const navigation = z.strictObject({ before: text.optional(), current: text.optional(), after: text.optional() })
const list = z.array(z.strictObject({ text, level: z.number().int().min(0).max(3).optional() })).max(40)

function field(type, value) {
  return z.strictObject({ type: z.literal(type), label: label.optional(), value })
}

const commonFields = [
  field('text', text), field('full', text), field('date', text),
  field('link', z.strictObject({ text, url: httpsUrl })), field('image', image),
]
const biographyField = z.discriminatedUnion('type', [
  ...commonFields, field('list', list), field('tree', list), field('band', label),
])
const electionField = z.discriminatedUnion('type', [
  ...commonFields, field('thumb', image), field('inline', image), field('color', color),
  field('navigation', navigation), field('beforeAfter', navigation),
  z.strictObject({ type: z.literal('divider'), label: label.optional() }),
])
const row = z.discriminatedUnion('type', [
  ...[['text', text], ['date', text], ['image', image], ['color', color]].map(([type, value]) => z.strictObject({
    type: z.literal(type), label: label.optional(), cells: z.array(value.nullable()).min(1).max(12),
  })),
  field('full', text),
])
const comparison = z.strictObject({
  columns: z.number().int().min(1).max(12),
  rows: z.array(row).min(1).max(36),
}).refine(({ columns, rows }) => rows.every((item) => item.type === 'full' || item.cells.length === columns),
  'Every comparison row with cells must match the column count. Use null for a missing cell.')

const entry = z.union([text, z.strictObject({
  text,
  flag: asset.optional(),
  indent: z.number().int().min(0).max(3).optional(),
  format: z.enum(['plain', 'bold', 'italic', 'boldItalic']).optional(),
  status: z.enum(leaderStatuses.map(({ id }) => id).filter(Boolean)).optional(),
})])
const entries = z.array(entry).max(40).optional()
const battleSide = z.strictObject({
  belligerents: entries, commanders: entries, units: entries, strength: entries,
  losses: entries, combatSupport: entries, nonCombatSupport: entries,
})
const coordinate = z.number().min(0).max(100)
const battle = z.strictObject({
  kind: z.literal('battle'), title,
  subtitle: text.optional(), summary: text.optional(), image: asset.optional(), caption: text.optional(),
  details: z.strictObject({ date: entries, place: entries, result: entries, territorial: entries, civilian: entries }).optional(),
  sides: z.array(battleSide).max(3).optional(),
  lossesLayout: z.enum(['columns', 'single']).optional(),
  lossesSummary: entries, lossesTotal: entries,
  uniformFlags: z.boolean().optional(),
  headings: z.strictObject(Object.fromEntries(Object.keys(defaultBattleHeadings).map((key) => [key, label.optional()]))).optional(),
  map: z.strictObject({
    src: asset, caption: text.optional(),
    marker: z.strictObject({ x: coordinate, y: coordinate }).optional().describe('Marker in percentages. Omit for an unmarked map.'),
  }).optional(),
})

export const schemas = {
  biography: z.strictObject({ kind: z.literal('biography'), title, fields: z.array(biographyField).max(50).optional() }),
  election: z.strictObject({ kind: z.literal('election'), title, fields: z.array(electionField).max(50).optional(), comparison: comparison.optional() }),
  battle,
}
export const kindSchema = z.enum(Object.keys(schemas))
export const connectorDocument = z.discriminatedUnion('kind', Object.values(schemas))
