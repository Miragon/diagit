export const wrapped = (p: Promise<number>): Promise<number> =>
  p.then((n) => Promise.resolve(n + 1))
