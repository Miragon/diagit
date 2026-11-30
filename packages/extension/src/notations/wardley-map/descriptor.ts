import type { NotationDescriptor } from '../NotationDescriptor'

export const WARDLEY_MAP: NotationDescriptor = {
  id: 'wardley-map',
  label: 'Wardley Map',
  extensions: ['owm', 'wmap'],
  scriptGroup: 'miragon',
  diffable: false,
}
