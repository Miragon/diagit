import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bpmnNotations } from '../../src/views/blob-viewer/utils/bpmnNotations'
import { dmnNotations } from '../../src/views/blob-viewer/utils/dmnNotations'
import { excalidrawNotations } from '../../src/views/blob-viewer/utils/excalidrawNotations'
import { miragonNotations } from '../../src/views/blob-viewer/utils/miragonNotations'
import { NOTATION_CATALOG } from '../../src/notations/notationCatalog'
import { BLOB_SCRIPT_GROUPS } from '../../src/notations/NotationDescriptor'

const entrypoints = readdirSync(resolve(process.cwd(), 'entrypoints'))

describe('blob script groups', () => {
  it('gives every notation a group that has a blob script', () => {
    for (const notation of NOTATION_CATALOG) {
      expect(BLOB_SCRIPT_GROUPS).toContain(notation.scriptGroup)
    }
  })

  it('has a blob entrypoint per host and group, and every group is in use', () => {
    for (const group of BLOB_SCRIPT_GROUPS) {
      expect(NOTATION_CATALOG.some((notation) => notation.scriptGroup === group)).toBe(true)
      expect(entrypoints).toContain(`github-blob-${group}.content.ts`)
      expect(entrypoints).toContain(`gitlab-blob-${group}.content.ts`)
    }
  })

  it('loads exactly the notations of the catalog in each group', () => {
    const loaded = {
      bpmn: bpmnNotations(),
      dmn: dmnNotations(),
      excalidraw: excalidrawNotations(),
      miragon: miragonNotations(),
    }
    for (const group of BLOB_SCRIPT_GROUPS) {
      const inCatalog = NOTATION_CATALOG.filter((n) => n.scriptGroup === group).map((n) => n.id)
      expect(loaded[group].map((n) => n.descriptor.id)).toEqual(inCatalog)
    }
  })
})
