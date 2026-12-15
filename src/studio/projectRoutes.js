export const projectKinds = {
  biography: 'Biography',
  election: 'Election',
  battle: 'Battle',
}

export function projectPath({ kind, id }) {
  return `/${kind}/${id}`
}

export const isConnectorDraftId = (id) => typeof id === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)
