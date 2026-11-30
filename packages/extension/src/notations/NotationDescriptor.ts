export const BLOB_SCRIPT_GROUPS = ['bpmn', 'dmn', 'excalidraw', 'miragon'] as const
export type BlobScriptGroup = (typeof BLOB_SCRIPT_GROUPS)[number]

export interface NotationDescriptor {
  readonly id: string
  readonly label: string
  readonly scriptGroup: BlobScriptGroup
  readonly extensions: readonly string[]
  readonly diffable: boolean
  readonly showsBpmnIoLogo?: boolean
}
