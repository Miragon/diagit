export const id = (node: { parent?: { id: string } }): string | undefined =>
  node.parent && node.parent.id
