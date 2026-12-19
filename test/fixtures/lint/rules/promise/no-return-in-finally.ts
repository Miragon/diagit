export const tidy = (p: Promise<number>): Promise<number> =>
  p.finally(() => {
    return 1
  })
