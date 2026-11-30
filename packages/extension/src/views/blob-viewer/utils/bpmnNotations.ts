import type { Notation } from '../../../notations/Notation'
import { BpmnNotation } from '../../../notations/bpmn/BpmnNotation'

export const bpmnNotations = (): Notation[] => [new BpmnNotation()]
