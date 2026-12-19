export const call = (p: Promise<number>, callback: (n: number) => void): Promise<void> =>
  p.then((n) => callback(n))
