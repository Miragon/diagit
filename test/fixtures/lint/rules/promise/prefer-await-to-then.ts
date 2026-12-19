export const next = (value: Promise<number>): Promise<number> => value.then((n) => n + 1)
