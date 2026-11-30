import type { Notation } from '../../../notations/Notation'
import { ExcalidrawNotation } from '../../../notations/excalidraw/ExcalidrawNotation'

export const excalidrawNotations = (): Notation[] => [new ExcalidrawNotation()]
