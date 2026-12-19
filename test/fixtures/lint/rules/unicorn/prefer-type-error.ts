export const check = (value: unknown): void => {
  if (typeof value !== 'string') {
    throw new Error('not a string')
  }
}
