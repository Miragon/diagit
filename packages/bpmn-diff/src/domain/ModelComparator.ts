import type { Bounds, DiagramDiff, DiffElement, ParsedModel } from './model'
import { SemanticSignature } from './SemanticSignature'

const BOUNDS_KEYS = ['x', 'y', 'width', 'height'] as const satisfies readonly (keyof Bounds)[]

export class ModelComparator {
  private readonly signature = new SemanticSignature()

  compare(oldModel: ParsedModel, newModel: ParsedModel): DiagramDiff {
    const diff: DiagramDiff = { added: [], removed: [], changed: [], moved: [] }

    for (const [id, element] of newModel) {
      const old = oldModel.get(id)
      if (!old) {
        diff.added.push(id)
      } else if (this.semanticChanged(old, oldModel, element, newModel)) {
        diff.changed.push(id)
      } else if (this.layoutChanged(old, element)) {
        diff.moved.push(id)
      }
    }

    for (const id of oldModel.keys()) {
      if (!newModel.has(id)) {
        diff.removed.push(id)
      }
    }

    return diff
  }

  private semanticChanged(
    old: DiffElement,
    oldModel: ParsedModel,
    element: DiffElement,
    newModel: ParsedModel,
  ): boolean {
    return (
      this.signature.of(old.businessObject, oldModel) !==
      this.signature.of(element.businessObject, newModel)
    )
  }

  private layoutChanged(a: DiffElement, b: DiffElement): boolean {
    if (this.boundsChanged(a, b) || this.boundsChanged(a.labelBounds, b.labelBounds)) {
      return true
    }
    return this.waypointSignature(a.waypoints) !== this.waypointSignature(b.waypoints)
  }

  private boundsChanged(a: Bounds | undefined, b: Bounds | undefined): boolean {
    return BOUNDS_KEYS.some((key) => a?.[key] !== b?.[key])
  }

  private waypointSignature(points: DiffElement['waypoints']): string {
    if (!points) {
      return ''
    }
    return JSON.stringify(points.map((point) => [point.x, point.y]))
  }
}
