export const projectKinds = {
  biography: 'Biography',
  election: 'Election',
  battle: 'Battle',
}

export function projectPath({ kind, id }) {
  return `/${kind}/${id}`
}
