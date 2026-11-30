import type { Notation } from '../../../notations/Notation'
import { DmnNotation } from '../../../notations/dmn/DmnNotation'

export const dmnNotations = (): Notation[] => [new DmnNotation()]
