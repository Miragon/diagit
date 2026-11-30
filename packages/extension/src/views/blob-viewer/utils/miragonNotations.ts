import type { Notation } from '../../../notations/Notation'
import { WardleyMapNotation } from '../../../notations/wardley-map/WardleyMapNotation'
import { TeamTopologiesNotation } from '../../../notations/team-topologies/TeamTopologiesNotation'
import { EventStormingNotation } from '../../../notations/event-storming/EventStormingNotation'
import { ContextMapNotation } from '../../../notations/context-map/ContextMapNotation'
import { ValueChainNotation } from '../../../notations/value-chain/ValueChainNotation'

export const miragonNotations = (): Notation[] => [
  new WardleyMapNotation(),
  new TeamTopologiesNotation(),
  new EventStormingNotation(),
  new ContextMapNotation(),
  new ValueChainNotation(),
]
