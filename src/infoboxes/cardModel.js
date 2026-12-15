import createId from './helpers/createId.js'

export const labels = {
  text: 'Labelled text', full: 'Full-width text', band: 'Section heading',
  date: 'Date', link: 'Link', image: 'Image', thumb: 'Thumbnail', inline: 'Inline image',
  list: 'List', tree: 'Nested list', group: 'Group',
  color: 'Colour', divider: 'Divider', navigation: 'Election navigation',
  beforeAfter: 'Before and after', election: 'Election table',
}

export const standardTypes = ['text', 'full', 'date', 'link', 'image', 'list', 'tree', 'band']
export const electionTypes = ['text', 'full', 'date', 'link', 'image', 'thumb', 'inline', 'color', 'divider', 'navigation', 'beforeAfter']

export function makeColumn() {
  return { id: createId() }
}

export function initialValue(type) {
  if (['image', 'thumb', 'inline'].includes(type)) return { src: '', alt: '', caption: '', showCaption: false }
  if (['navigation', 'beforeAfter'].includes(type)) return { before: '', current: '', after: '' }
  if (type === 'link') return { text: '', url: '' }
  if (['list', 'tree'].includes(type)) return [{ id: createId(), text: '', level: 0 }]
  if (type === 'color') return '#295ca0'
  return ''
}

export function makeBlock(kind, data = {}) {
  const block = { id: createId(), kind, label: labels[kind], ...data }
  if (kind === 'group') return { children: [], ...block }
  if (kind === 'election') return { columns: [makeColumn(), makeColumn()], rows: [], ...block }
  return { value: initialValue(kind), ...block }
}

export function makeRow(kind, columns, label = labels[kind], values = []) {
  return {
    id: createId(),
    kind,
    label,
    mode: 'cells',
    cells: Object.fromEntries(columns.map(({ id }, index) => [id, values[index] ?? initialValue(kind)])),
  }
}

const field = (label, value, kind = 'text') => makeBlock(kind, { label, value })
const band = (value) => field(value, value, 'band')
const image = (label, src, caption = '', kind = 'image') => field(label, {
  src, alt: label, caption, showCaption: Boolean(caption),
}, kind)
const group = (label, children) => makeBlock('group', { label, children })

function biographyExample() {
  return {
    title: 'Ada Lovelace',
    blocks: [
      image('Portrait', '/presets/ada.jpg', 'Portrait of Ada Lovelace by Alfred Edward Chalon'),
      field('Born', '10 December 1815, London'),
      field('Died', '27 November 1852, London'),
      field('Occupation', 'Mathematician and writer'),
      field('Known for', 'Notes on the Analytical Engine'),
    ],
  }
}

function electionExample(parliamentary = false) {
  const columns = [makeColumn(), makeColumn()]
  const rows = parliamentary ? [
    makeRow('text', columns, 'Party list', ["'''Aurora Civic List'''", 'Union for the City']),
    makeRow('color', columns, '', ['#1b4d7e', '#873731']),
    makeRow('text', columns, 'Votes', ['18,340', '16,285']),
    makeRow('text', columns, 'Percentage', ['52.97%', '47.03%']),
    makeRow('text', columns, 'Seats', ['13', '11']),
  ] : [
    makeRow('image', columns, '', [
      { src: '/presets/obama.jpg', alt: 'Barack Obama' },
      { src: '/presets/mccain.jpg', alt: 'John McCain' },
    ]),
    makeRow('color', columns, '', ['#365ba7', '#b3293b']),
    makeRow('text', columns, 'Nominee', ["'''Barack Obama'''", 'John McCain']),
    makeRow('text', columns, 'Party', ['Democratic', 'Republican']),
    makeRow('text', columns, 'Running mate', ['Joe Biden', 'Sarah Palin']),
    makeRow('text', columns, 'Electoral vote', ['365', '173']),
    makeRow('text', columns, 'Popular vote', ['69,498,516', '59,948,323']),
    makeRow('text', columns, 'Percentage', ['52.9%', '45.7%']),
  ]
  return makeBlock('election', { label: 'Results', columns, rows })
}

export const biographyTemplates = [
  { title: 'Biographical details', make: () => group('Biographical details', [
    band('Biographical details'), field('Born', ''), field('Nationality', ''), field('Education', ''), field('Occupation', ''),
  ]) },
  { title: 'Political office', make: () => group('Political office', [
    band('Political office'), field('In office', ''), field('Preceded by', ''), field('Succeeded by', ''), field('Party', ''),
  ]) },
  { title: 'Military service', make: () => group('Military service', [
    band('Military service'), field('Branch', ''), field('Years of service', ''), field('Rank', ''), field('Battles and wars', ''),
  ]) },
]

const electionHeader = () => group('Header', [
  image('Flag', '/presets/us.svg', '', 'thumb'),
  field('Previous and next election', { before: '2004', current: '4 November 2008', after: '2012' }, 'navigation'),
])

const electionFooter = () => group('Map and outcome', [
  makeBlock('divider'),
  image('Results map', '/presets/electoral-college-2008.svg', 'Results by state. Map by Gage.'),
  field('President before and after', { before: 'George W. Bush', after: 'Barack Obama' }, 'beforeAfter'),
])

export const electionTemplates = [
  { title: 'Header with navigation', make: electionHeader },
  { title: 'Presidential election', make: () => electionExample() },
  { title: 'Parliamentary election', make: () => electionExample(true) },
  { title: 'Map and election outcome', make: electionFooter },
]

export function starter(kind) {
  if (kind === 'biography') return biographyExample()
  return {
    title: '2008 United States presidential election',
    blocks: [electionHeader(), electionExample(), electionFooter()],
  }
}
