import type { DiffLoaders } from '../../git-hosts/DiffSource'
import type { DiagramComparison, DiagramDiffer } from '../../notations/Notation'

export type LoadedModel = PromiseSettledResult<string | null>

const NO_CHANGES: DiagramComparison = {
  diff: { added: [], removed: [], changed: [], moved: [] },
  detail: () => null,
}

/** The old and the new version of a changed file, each loaded, missing or failed. */
export class ModelVersions {
  private constructor(
    readonly base: LoadedModel,
    readonly head: LoadedModel,
  ) {}

  static async load({ loadOld, loadNew }: DiffLoaders): Promise<ModelVersions> {
    const [base, head] = await Promise.allSettled([
      Promise.resolve().then(loadOld),
      Promise.resolve().then(loadNew),
    ])
    return new ModelVersions(base, head)
  }

  get bothLoaded(): boolean {
    return [this.base, this.head].every((model) => model.status === 'fulfilled' && !!model.value)
  }

  get fileDeleted(): boolean {
    const oldVersionLoaded = this.base.status === 'fulfilled' && !!this.base.value
    const newVersionMissing = this.head.status === 'fulfilled' && this.head.value === null
    return oldVersionLoaded && newVersionMissing
  }

  /** The changes between both versions; null when a version failed or the differ could not compare. */
  async compare(differ: DiagramDiffer): Promise<DiagramComparison | null> {
    if (this.base.status === 'rejected' || this.head.status === 'rejected') {
      return null
    }
    if (!this.base.value || !this.head.value) {
      return NO_CHANGES
    }
    try {
      return await differ.compare(this.base.value, this.head.value)
    } catch {
      return null
    }
  }
}
