const limit = 1_000_000
const prefix = 'infobox-studio:recovery:v2:'
const journalKey = (key) => prefix + key

export function readLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

export function readJournal(key) {
  return readLocal(journalKey(key))
}

export function listFullDraftBackups() {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix))
      .map(readLocal).filter((entry) => entry?.value && !entry.patches)
  } catch {
    return []
  }
}

function encode(value) {
  let remaining = limit
  try {
    const json = JSON.stringify(value, (key, item) => {
      remaining -= key.length + (typeof item === 'string' ? item.length : 0)
      if (remaining < 0) throw new RangeError()
      return item
    })
    return json.length <= limit ? json : null
  } catch {
    return null
  }
}

function collectChanges(before, after, path, changes) {
  if (before === after) return
  if (before && after && typeof before === 'object' && typeof after === 'object' &&
      Array.isArray(before) === Array.isArray(after)) {
    for (const key of Object.keys(before)) {
      if (!Object.hasOwn(after, key)) changes.push([path.concat(key)])
    }
    for (const key of Object.keys(after)) {
      collectChanges(before[key], after[key], path.concat(key), changes)
    }
    if (Array.isArray(after) && before.length !== after.length) {
      changes.push([path.concat('length'), after.length])
    }
    return
  }
  changes.push([path, after])
}

function applyChanges(value, changes) {
  const result = structuredClone(value)
  for (const [path, replacement] of changes) {
    if (!path.length) return replacement
    const parent = path.slice(0, -1).reduce((object, key) => object[key], result)
    const key = path.at(-1)
    if (replacement === undefined) delete parent[key]
    else Object.defineProperty(parent, key, key === 'length' && Array.isArray(parent)
      ? { value: replacement }
      : { value: replacement, configurable: true, enumerable: true, writable: true })
  }
  return result
}

export function recoverDraft(journal, stored) {
  if (!journal?.patches) return journal
  const start = journal.patches.findIndex(({ from }) => from === stored?.revision)
  if (start < 0) return null
  try {
    return journal.patches.slice(start).reduce((current, patch) => ({
      ...patch.record, value: applyChanges(current.value, patch.changes),
    }), stored)
  } catch {
    return null
  }
}

export function journalDraft(record, previous) {
  try {
    let json = encode(record)
    if (!json && previous) {
      // Keep small edits recoverable even when an existing upload makes the full draft too large.
      const current = readJournal(record.key)
      const pending = current?.patches?.at(-1)?.record.revision === previous.revision ? current.patches : []
      const { value, ...metadata } = record
      const changes = []
      collectChanges(previous.value, value, [], changes)
      json = encode({
        revision: record.revision,
        patches: [...pending, { from: previous.revision, record: metadata, changes }],
      })
    }
    if (json) localStorage.setItem(journalKey(record.key), json)
  } catch {
    // The IndexedDB transaction handles uploads and larger documents.
  }
}

export function clearJournal(record) {
  try {
    if (readJournal(record.key)?.revision === record.revision) {
      localStorage.removeItem(journalKey(record.key))
    }
  } catch {
    // The durable copy already lives in IndexedDB.
  }
}
