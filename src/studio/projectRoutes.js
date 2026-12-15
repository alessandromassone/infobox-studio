export const projectKinds = {
  biography: 'Biography',
  election: 'Election',
  battle: 'Battle',
}

export const defaultDraftKeys = { biography: 'card-biography', election: 'card-election', battle: 'Battle' }

export function projectPath({ kind, id }) {
  return `/${kind}/${id}`
}

export const isConnectorDraftId = (id) => typeof id === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)

export function draftPath({ kind, key }) {
  if (key.startsWith('project:')) return `/${kind}/${key.slice('project:'.length)}`
  if (key.startsWith('connector:')) return `/${kind}?draft=${key.slice('connector:'.length)}`
  return `/${kind}`
}
