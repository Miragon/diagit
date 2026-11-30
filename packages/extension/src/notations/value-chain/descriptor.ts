import type { NotationDescriptor } from '../NotationDescriptor'

export const VALUE_CHAIN: NotationDescriptor = {
  id: 'value-chain',
  label: 'Value Chain',
  extensions: ['vc', 'vc.json'],
  scriptGroup: 'miragon',
  diffable: false,
}
