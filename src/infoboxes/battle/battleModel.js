import createId from '../helpers/createId.js'
export const detailSections = [
  { key: 'date', label: 'Data' },
  { key: 'place', label: 'Luogo' },
  { key: 'result', label: 'Esito' },
  { key: 'territorial', label: 'Modifiche territoriali' },
  { key: 'civilian', label: 'Vittime civili' },
]

export const sideSections = [
  { key: 'belligerents', label: 'Schieramenti' },
  { key: 'commanders', label: 'Comandanti' },
  { key: 'units', label: 'Unità coinvolte' },
  { key: 'strength', label: 'Forze in campo' },
  { key: 'losses', label: 'Perdite' },
]

export const leaderStatuses = [
  { id: '', label: 'Nessuno', mark: '' },
  { id: 'pow', label: 'Prigioniero di guerra', mark: '(PG)' },
  { id: 'executed', label: 'Giustiziato', mark: '(giu.)' },
  { id: 'dow', label: 'Morto per le ferite', mark: '(MF)' },
  { id: 'mia', label: 'Disperso in azione', mark: '(DA)' },
  { id: 'kia', label: 'Caduto in battaglia', mark: '†' },
  { id: 'surrendered', label: 'Arreso', mark: '(arr.)' },
]

export const createEntry = (text = '', attributes = {}) => ({
  id: createId(),
  text,
  indent: 0,
  format: 'plain',
  flag: '',
  flagHeight: 14,
  status: '',
  ...attributes,
})

const asset = (filename) => `/presets/${filename}`
const flag = (text, filename, attributes) => [text, { flag: asset(filename), ...attributes }]
const entries = (items = []) => items.map((item) => Array.isArray(item) ? createEntry(...item) : createEntry(item))
const mapSections = (sections, values, map) => Object.fromEntries(
  sections.map(({ key, label }) => [key, map(values?.[key], label)])
)

const exampleBattles = {
  okinawa: {
    title: 'Battaglia di Okinawa',
    subtitle: 'Teatro del Pacifico della seconda guerra mondiale',
    image: asset('okinawa.jpg'),
    caption: 'Un marine statunitense sulla cresta di Wana, 18 maggio 1945.',
    details: {
      date: ['1 aprile – 22 giugno 1945'], place: ['Okinawa, isole Ryūkyū, Giappone'], result: ['Vittoria alleata'],
      civilian: ['Decine di migliaia di civili di Okinawa persero la vita.'],
    },
    units: true,
    civilian: true,
    map: { visible: true, src: asset('japan.svg'), caption: 'Okinawa nell’arcipelago giapponese. <a href="https://commons.wikimedia.org/wiki/File:Japan_location_map_with_side_map_of_the_Ryukyu_Islands.svg">Maximilian Dörrbecker</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.', marker: true, x: 82, y: 84 },
    sides: [
      {
        belligerents: [flag('Stati Uniti', 'us-1912.svg'), flag('Regno Unito', 'uk.svg', { indent: 1 })],
        commanders: [['Simon B. Buckner Jr.', { status: 'kia' }], 'Chester W. Nimitz'],
        units: [['10ª Armata', { format: 'bold' }], ['III Corpo anfibio', { indent: 1 }], 'Quinta Flotta'],
        strength: ['10ª Armata e forze navali alleate'],
        losses: ['Oltre 12.000 morti o dispersi'],
      },
      {
        belligerents: [flag('Impero giapponese', 'japan-empire.svg')],
        commanders: ['Mitsuru Ushijima', 'Isamu Chō'],
        units: ['32ª Armata'],
        strength: ['Guarnigione della 32ª Armata e forze locali'],
        losses: ['Oltre 100.000 morti'],
      },
    ],
  },
  somme: {
    title: 'Battaglia della Somme',
    subtitle: 'Fronte occidentale della prima guerra mondiale',
    image: asset('somme.svg'),
    caption: 'Mappa dell’offensiva della Somme, 1916. <a href="https://commons.wikimedia.org/wiki/File:Map_of_the_Battle_of_the_Somme,_1916.svg">Grandiose, U.S. Army e Giro720</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.',
    details: { date: ['1 luglio – 18 novembre 1916'], place: ['Valle della Somme, Francia'], result: ['Esito inconcludente'] },
    sides: [
      {
        belligerents: [flag('Impero britannico', 'uk.svg'), flag('Francia', 'france.svg')],
        commanders: ['Douglas Haig', 'Henry Rawlinson', 'Ferdinand Foch'],
        strength: ['Forze britanniche e francesi'],
        losses: ['Oltre 600.000 tra morti, feriti e dispersi'],
      },
      {
        belligerents: ['Impero tedesco'],
        commanders: ['Erich von Falkenhayn', 'Fritz von Below'],
        strength: ['Forze imperiali tedesche'],
        losses: ['Centinaia di migliaia di morti, feriti e dispersi'],
      },
    ],
  },
  poltava: {
    title: 'Battaglia di Poltava',
    subtitle: 'Grande guerra del Nord',
    image: asset('poltava.jpg'),
    caption: 'La battaglia di Poltava, dipinto di Denis Martens il Giovane.',
    details: {
      date: ['8 luglio 1709 (calendario gregoriano)'],
      place: ['Poltava, nell’odierna Ucraina'],
      result: ['Vittoria russa', ['Ripiegamento di Carlo XII verso l’Impero ottomano', { indent: 1 }]],
    },
    sides: [
      { belligerents: ['Svezia', 'Cosacchi di Ivan Mazepa'], commanders: ['Carlo XII', 'Carl Gustaf Rehnskiöld', 'Ivan Mazepa'], strength: ['Armata svedese e alleati cosacchi'], losses: ['Migliaia di morti e prigionieri'] },
      { belligerents: ['Regno russo'], commanders: ['Pietro I', 'Boris Šeremetev', 'Aleksandr Menšikov'], strength: ['Armata di Pietro I'], losses: ['Circa 1.300 morti'] },
    ],
  },
  lutzen: {
    title: 'Battaglia di Lützen (1813)',
    subtitle: 'Guerra della Sesta coalizione',
    image: asset('lutzen.jpg'),
    caption: 'Napoleone con le sue truppe, incisione di Andreas Fleischmann.',
    details: { date: ['2 maggio 1813'], place: ['Presso Lützen, a sud-ovest di Lipsia'], result: ['Vittoria franco-polacca'] },
    sides: [
      { belligerents: [flag('Impero francese', 'france.svg'), 'Ducato di Varsavia'], commanders: ['Napoleone I'], strength: ['Armata francese e contingenti alleati'], losses: ['Migliaia di morti e feriti'] },
      { belligerents: ['Regno di Prussia', 'Impero russo'], commanders: ['Peter Wittgenstein', 'Gebhard von Blücher', ['Gerhard von Scharnhorst', { status: 'dow' }]], strength: ['Armata russo-prussiana'], losses: ['Migliaia di morti e feriti'] },
    ],
  },
  constantinople: {
    title: 'Caduta di Costantinopoli',
    subtitle: 'Guerre bizantino-ottomane',
    image: asset('constantinople.jpg'),
    caption: 'L’assedio di Costantinopoli in una miniatura del XV secolo, BnF.',
    details: {
      date: ['6 aprile – 29 maggio 1453'], place: ['Costantinopoli, oggi Istanbul'],
      result: ['Vittoria ottomana e fine dell’Impero bizantino'],
      territorial: ['Costantinopoli passa sotto il controllo ottomano.'],
    },
    territory: true,
    sides: [
      { belligerents: ['Impero ottomano'], commanders: ['Maometto II', 'Zagan Pascià'], strength: ['Esercito e flotta ottomani'], losses: ['Stime incerte'] },
      { belligerents: [flag('Impero bizantino', 'byzantine.svg'), 'Repubblica di Genova', 'Repubblica di Venezia'], commanders: [['Costantino XI Paleologo', { status: 'kia' }], ['Giovanni Giustiniani Longo', { status: 'dow' }]], strength: ['Guarnigione bizantina e volontari alleati'], losses: ['Stime incerte'] },
    ],
  },
  'lutzen-1632': {
    title: 'Battaglia di Lützen (1632)',
    subtitle: 'Guerra dei Trent’anni',
    image: asset('lutzen-1632.jpg'),
    caption: 'La morte di Gustavo II Adolfo, dipinto di Carl Wahlbom.',
    details: { date: ['16 novembre 1632 (calendario gregoriano)'], place: ['Presso Lützen, in Sassonia'], result: ['Vittoria protestante'] },
    sides: [
      { belligerents: ['Regno di Svezia'], commanders: [['Gustavo II Adolfo', { status: 'kia' }], 'Bernardo di Sassonia-Weimar'], strength: ['Armata svedese e alleati protestanti'], losses: ['Migliaia di morti e feriti'] },
      { belligerents: ['Sacro Romano Impero'], commanders: ['Albrecht von Wallenstein', ['Gottfried Heinrich von Pappenheim', { status: 'dow' }]], strength: ['Armata imperiale'], losses: ['Migliaia di morti e feriti'] },
    ],
  },
}

export const presets = Object.entries(exampleBattles).map(([id, { title }]) => ({ id, label: title }))

export function createBattle(id) {
  const example = Object.hasOwn(exampleBattles, id) ? exampleBattles[id] : {}
  return {
    title: example.title ?? '',
    subtitle: example.subtitle ?? '',
    image: example.image ?? '',
    caption: example.caption ?? '',
    summary: '',
    units: example.units ?? false,
    territory: example.territory ?? false,
    civilian: example.civilian ?? false,
    third: false,
    headings: mapSections([...detailSections, ...sideSections], {}, (_, label) => label),
    details: mapSections(detailSections, example.details, entries),
    sides: Array.from({ length: 3 }, (_, index) => mapSections(sideSections, example.sides?.[index], entries)),
    map: { visible: false, src: '', caption: '', marker: true, x: 50, y: 50, ...example.map },
  }
}
