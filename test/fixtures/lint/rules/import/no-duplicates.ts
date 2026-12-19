import { join } from 'node:path'
import { dirname } from 'node:path'

export const parent = (path: string): string => join(dirname(path), '..')
