import createId from '../helpers/createId.js'
export const detailSections = [
  { key: 'date', label: 'Date' },
  { key: 'place', label: 'Location' },
  { key: 'result', label: 'Result' },
  { key: 'territorial', label: 'Territorial changes' },
  { key: 'civilian', label: 'Civilian casualties' },
]

export const sideSections = [
  { key: 'belligerents', label: 'Belligerents' },
  { key: 'commanders', label: 'Commanders and leaders' },
  { key: 'units', label: 'Units involved' },
  { key: 'strength', label: 'Strength' },
  { key: 'losses', label: 'Casualties and losses' },
]

export const supportSections = [
  { key: 'combatSupport', label: 'Combat support' },
  { key: 'nonCombatSupport', label: 'Non-combat support' },
]

const LEGACY_DEFAULT_HEADINGS = {
  date: 'Data',
  place: 'Luogo',
  result: 'Esito',
  territorial: 'Modifiche territoriali',
  civilian: 'Vittime civili',
  belligerents: 'Schieramenti',
  commanders: 'Comandanti',
  units: 'Unità coinvolte',
  strength: 'Forze in campo',
  losses: 'Perdite',
  combatSupport: 'Sostegno in combattimento',
  nonCombatSupport: 'Sostegno non in combattimento',
}

export const defaultBattleHeadings = Object.fromEntries(
  [...detailSections, ...sideSections, ...supportSections].map(({ key, label }) => [key, label])
)

export function resolveBattleHeadings(headings) {
  const source = headings && typeof headings === 'object' ? headings : {}
  const resolved = {}
  for (const [key, value] of Object.entries(source)) {
    if (
      typeof value === 'string'
      && Object.hasOwn(LEGACY_DEFAULT_HEADINGS, key)
      && value === LEGACY_DEFAULT_HEADINGS[key]
    ) {
      resolved[key] = defaultBattleHeadings[key]
    } else {
      resolved[key] = value
    }
  }
  return resolved
}

export const hasVisibleEntry = (entry) => Boolean(entry && (entry.text || entry.flag || entry.indent === 3))

export function isUniformFlagsEnabled(battle) {
  if (typeof battle?.uniformFlags === 'boolean') return battle.uniformFlags
  const detailItems = Object.values(battle?.details || {}).flat()
  const sideItems = (battle?.sides || []).flatMap((side) => Object.values(side || {}).flat())
  const extraItems = [
    ...(Array.isArray(battle?.lossesSummary) ? battle.lossesSummary : []),
    ...(Array.isArray(battle?.lossesTotal) ? battle.lossesTotal : []),
  ]
  const hasCustomHeight = [...detailItems, ...sideItems, ...extraItems].some(
    (entry) => entry?.flag && entry.flagHeight != null && Number(entry.flagHeight) !== 14
  )
  return !hasCustomHeight
}

export const leaderStatuses = [
  { id: '', label: 'None', mark: '' },
  { id: 'pow', label: 'Prisoner of war', mark: '(POW)' },
  { id: 'executed', label: 'Executed', mark: '(exec.)' },
  { id: 'dow', label: 'Died of wounds', mark: '(DOW)' },
  { id: 'mia', label: 'Missing in action', mark: '(MIA)' },
  { id: 'kia', label: 'Killed in action', mark: '†' },
  { id: 'surrendered', label: 'Surrendered', mark: '(surr.)' },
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
    title: 'Battle of Okinawa',
    subtitle: 'Pacific theater of World War II',
    image: asset('okinawa.jpg'),
    caption: 'A U.S. Marine on Wana Ridge, 18 May 1945.',
    details: {
      date: ['1 April – 22 June 1945'], place: ['Okinawa, Ryukyu Islands, Japan'], result: ['Allied victory'],
      civilian: ['Tens of thousands of Okinawan civilians were killed.'],
    },
    units: true,
    civilian: true,
    map: { visible: true, src: asset('japan.svg'), caption: 'Okinawa in the Japanese archipelago. <a href="https://commons.wikimedia.org/wiki/File:Japan_location_map_with_side_map_of_the_Ryukyu_Islands.svg">Maximilian Dörrbecker</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.', marker: true, x: 82, y: 84 },
    sides: [
      {
        belligerents: [flag('United States', 'us-1912.svg'), flag('United Kingdom', 'uk.svg', { indent: 1 })],
        commanders: [['Simon B. Buckner Jr.', { status: 'kia' }], 'Chester W. Nimitz'],
        units: [['Tenth Army', { format: 'bold' }], ['III Amphibious Corps', { indent: 1 }], 'Fifth Fleet'],
        strength: ['Tenth Army and Allied naval forces'],
        losses: ['Over 12,000 killed or missing'],
      },
      {
        belligerents: [flag('Empire of Japan', 'japan-empire.svg')],
        commanders: ['Mitsuru Ushijima', 'Isamu Chō'],
        units: ['32nd Army'],
        strength: ['32nd Army garrison and local forces'],
        losses: ['Over 100,000 killed'],
      },
    ],
  },
  somme: {
    title: 'Battle of the Somme',
    subtitle: 'Western Front of World War I',
    image: asset('somme.svg'),
    caption: 'Map of the Somme offensive, 1916. <a href="https://commons.wikimedia.org/wiki/File:Map_of_the_Battle_of_the_Somme,_1916.svg">Grandiose, U.S. Army and Giro720</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.',
    details: { date: ['1 July – 18 November 1916'], place: ['Somme Valley, France'], result: ['Inconclusive'] },
    sides: [
      {
        belligerents: [flag('British Empire', 'uk.svg'), flag('France', 'france.svg')],
        commanders: ['Douglas Haig', 'Henry Rawlinson', 'Ferdinand Foch'],
        strength: ['British and French forces'],
        losses: ['Over 600,000 killed, wounded, or missing'],
      },
      {
        belligerents: ['German Empire'],
        commanders: ['Erich von Falkenhayn', 'Fritz von Below'],
        strength: ['Imperial German forces'],
        losses: ['Hundreds of thousands killed, wounded, or missing'],
      },
    ],
  },
  poltava: {
    title: 'Battle of Poltava',
    subtitle: 'Great Northern War',
    image: asset('poltava.jpg'),
    caption: 'The Battle of Poltava, painting by Denis Martens the Younger.',
    details: {
      date: ['8 July 1709 (Gregorian calendar)'],
      place: ['Poltava, present-day Ukraine'],
      result: ['Russian victory', ['Retreat of Charles XII to the Ottoman Empire', { indent: 1 }]],
    },
    sides: [
      { belligerents: ['Sweden', 'Cossacks of Ivan Mazepa'], commanders: ['Charles XII', 'Carl Gustaf Rehnskiöld', 'Ivan Mazepa'], strength: ['Swedish army and Cossack allies'], losses: ['Thousands killed and captured'] },
      { belligerents: ['Tsardom of Russia'], commanders: ['Peter I', 'Boris Sheremetev', 'Alexander Menshikov'], strength: ['Army of Peter I'], losses: ['Approx. 1,300 killed'] },
    ],
  },
  lutzen: {
    title: 'Battle of Lützen (1813)',
    subtitle: 'War of the Sixth Coalition',
    image: asset('lutzen.jpg'),
    caption: 'Napoleon with his troops, engraving by Andreas Fleischmann.',
    details: { date: ['2 May 1813'], place: ['Near Lützen, southwest of Leipzig'], result: ['Franco-Polish victory'] },
    sides: [
      { belligerents: [flag('French Empire', 'france.svg'), 'Duchy of Warsaw'], commanders: ['Napoleon I'], strength: ['French army and allied contingents'], losses: ['Thousands killed and wounded'] },
      { belligerents: ['Kingdom of Prussia', 'Russian Empire'], commanders: ['Peter Wittgenstein', 'Gebhard von Blücher', ['Gerhard von Scharnhorst', { status: 'dow' }]], strength: ['Russo-Prussian army'], losses: ['Thousands killed and wounded'] },
    ],
  },
  constantinople: {
    title: 'Fall of Constantinople',
    subtitle: 'Byzantine–Ottoman wars',
    image: asset('constantinople.jpg'),
    caption: 'The Siege of Constantinople in a 15th-century miniature, BnF.',
    details: {
      date: ['6 April – 29 May 1453'], place: ['Constantinople, present-day Istanbul'],
      result: ['Ottoman victory and end of the Byzantine Empire'],
      territorial: ['Constantinople comes under Ottoman control.'],
    },
    territory: true,
    sides: [
      { belligerents: ['Ottoman Empire'], commanders: ['Mehmed II', 'Zagan Pasha'], strength: ['Ottoman army and navy'], losses: ['Uncertain estimates'] },
      { belligerents: [flag('Byzantine Empire', 'byzantine.svg'), 'Republic of Genoa', 'Republic of Venice'], commanders: [['Constantine XI Palaiologos', { status: 'kia' }], ['Giovanni Giustiniani Longo', { status: 'dow' }]], strength: ['Byzantine garrison and allied volunteers'], losses: ['Uncertain estimates'] },
    ],
  },
  'lutzen-1632': {
    title: 'Battle of Lützen (1632)',
    subtitle: 'Thirty Years’ War',
    image: asset('lutzen-1632.jpg'),
    caption: 'The Death of Gustavus Adolphus, painting by Carl Wahlbom.',
    details: { date: ['16 November 1632 (Gregorian calendar)'], place: ['Near Lützen, Saxony'], result: ['Protestant victory'] },
    sides: [
      { belligerents: ['Kingdom of Sweden'], commanders: [['Gustavus Adolphus', { status: 'kia' }], 'Bernard of Saxe-Weimar'], strength: ['Swedish army and Protestant allies'], losses: ['Thousands killed and wounded'] },
      { belligerents: ['Holy Roman Empire'], commanders: ['Albrecht von Wallenstein', ['Gottfried Heinrich von Pappenheim', { status: 'dow' }]], strength: ['Imperial army'], losses: ['Thousands killed and wounded'] },
    ],
  },
}

export const presets = Object.entries(exampleBattles).map(([id, { title }]) => ({ id, label: title }))

export function createBattle(id) {
  const example = Object.hasOwn(exampleBattles, id) ? exampleBattles[id] : {}
  const allSideKeys = [...sideSections, ...supportSections]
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
    uniformFlags: example.uniformFlags ?? true,
    lossesLayout: example.lossesLayout ?? 'columns',
    lossesSummary: entries(example.lossesSummary),
    lossesTotal: entries(example.lossesTotal),
    headings: mapSections([...detailSections, ...sideSections, ...supportSections], {}, (_, label) => label),
    details: mapSections(detailSections, example.details, entries),
    sides: Array.from({ length: 3 }, (_, index) => mapSections(allSideKeys, example.sides?.[index], entries)),
    map: { visible: false, src: '', caption: '', marker: true, x: 50, y: 50, ...example.map },
  }
}
