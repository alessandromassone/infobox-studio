import createId from './helpers/createId.js'

export const labels = {
  text: 'Testo con etichetta', full: 'Testo a tutta larghezza', band: 'Titolo di sezione',
  date: 'Data', link: 'Collegamento', image: 'Immagine', thumb: 'Miniatura', inline: 'Immagine in cella',
  list: 'Elenco', tree: 'Elenco gerarchico', group: 'Gruppo',
  color: 'Colore', divider: 'Separatore', navigation: 'Navigazione elezioni',
  beforeAfter: 'Prima e dopo', election: 'Tabella elettorale',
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
      image('Ritratto', '/presets/ada.jpg', 'Ritratto di Ada Lovelace, Alfred Edward Chalon'),
      field('Nascita', '10 dicembre 1815, Londra'),
      field('Morte', '27 novembre 1852, Londra'),
      field('Attività', 'Matematica e scrittrice'),
      field('Nota per', 'Appunti sulla macchina analitica'),
    ],
  }
}

function electionExample(parliamentary = false) {
  const columns = [makeColumn(), makeColumn()]
  const rows = parliamentary ? [
    makeRow('text', columns, 'Lista', ["'''Lista civica Aurora'''", 'Unione per la città']),
    makeRow('color', columns, '', ['#1b4d7e', '#873731']),
    makeRow('text', columns, 'Voti', ['18.340', '16.285']),
    makeRow('text', columns, 'Percentuale', ['52,97%', '47,03%']),
    makeRow('text', columns, 'Seggi', ['13', '11']),
  ] : [
    makeRow('image', columns, '', [
      { src: '/presets/obama.jpg', alt: 'Barack Obama' },
      { src: '/presets/mccain.jpg', alt: 'John McCain' },
    ]),
    makeRow('color', columns, '', ['#365ba7', '#b3293b']),
    makeRow('text', columns, 'Candidato', ["'''Barack Obama'''", 'John McCain']),
    makeRow('text', columns, 'Partito', ['Democratico', 'Repubblicano']),
    makeRow('text', columns, 'Vicepresidente', ['Joe Biden', 'Sarah Palin']),
    makeRow('text', columns, 'Grandi elettori', ['365', '173']),
    makeRow('text', columns, 'Voto popolare', ['69.498.516', '59.948.323']),
    makeRow('text', columns, 'Percentuale', ['52,9%', '45,7%']),
  ]
  return makeBlock('election', { label: 'Risultati', columns, rows })
}

export const biographyTemplates = [
  { title: 'Dati biografici', make: () => group('Dati biografici', [
    band('Dati biografici'), field('Nascita', ''), field('Nazionalità', ''), field('Formazione', ''), field('Attività', ''),
  ]) },
  { title: 'Carica politica', make: () => group('Carica politica', [
    band('Carica politica'), field('Mandato', ''), field('Predecessore', ''), field('Successore', ''), field('Partito', ''),
  ]) },
  { title: 'Servizio militare', make: () => group('Servizio militare', [
    band('Servizio militare'), field('Corpo', ''), field('Periodo di servizio', ''), field('Grado', ''), field('Conflitti', ''),
  ]) },
]

const electionHeader = () => group('Intestazione', [
  image('Bandiera', '/presets/us.svg', '', 'thumb'),
  field('Elezione precedente e successiva', { before: '2004', current: '4 novembre 2008', after: '2012' }, 'navigation'),
])

const electionFooter = () => group('Mappa ed esito', [
  makeBlock('divider'),
  image('Mappa dei risultati', '/presets/electoral-college-2008.svg', 'Risultati per Stato. Carta di Gage.'),
  field('Presidente prima e dopo', { before: 'George W. Bush', after: 'Barack Obama' }, 'beforeAfter'),
])

export const electionTemplates = [
  { title: 'Intestazione con navigazione', make: electionHeader },
  { title: 'Elezioni presidenziali', make: () => electionExample() },
  { title: 'Elezioni parlamentari', make: () => electionExample(true) },
  { title: 'Mappa ed esito elettorale', make: electionFooter },
]

export function starter(kind) {
  if (kind === 'biography') return biographyExample()
  return {
    title: 'Elezioni presidenziali negli Stati Uniti del 2008',
    blocks: [electionHeader(), electionExample(), electionFooter()],
  }
}
