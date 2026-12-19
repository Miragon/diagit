const ids = <T = string>(values: T[]): T[] => values
export const names = ids<string>(['a'])
