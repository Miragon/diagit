export const byId = (ids: string[]): Record<string, boolean> =>
  ids.reduce((all, id) => ({ ...all, [id]: true }), {} as Record<string, boolean>)
