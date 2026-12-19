import type { DiagramComparison, DiagramDiff } from '../../notations/Notation'
import { WHOLE_FILE, type CodeDescription, type CodeFold } from '../../platform/ui/CodeFold'
import { ChangeCode } from './ChangeCode'

const ALL_CHANGES: CodeDescription = { title: 'All changes', details: ['Whole file'] }
const CATEGORIES_BY_PRIORITY = ['added', 'removed', 'changed', 'moved'] as const

export interface ChangeCodeEvents {
  readonly codeChanged: () => void
  readonly allChangesWanted: () => void
  readonly isEnlarged: () => boolean
}

/** Links a diff panel with the code below it: the code of the selected change, or the whole file. */
export class ChangeCodeLink {
  private readonly changeCode = new ChangeCode()
  private stopFollowingCode: (() => void) | null = null

  constructor(private readonly codeFold: CodeFold) {}

  attach(root: HTMLElement, events: ChangeCodeEvents): void {
    root.append(this.codeFold.element, this.changeCode.element)
    this.codeFold.alsoControls(this.changeCode.element)
    const stopFollowing = this.codeFold.onChange(events.codeChanged)
    const stopLeadingToComments = this.codeFold.onCommentsWanted(events.allChangesWanted)
    this.stopFollowingCode = () => {
      stopFollowing()
      stopLeadingToComments()
    }
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !events.isEnlarged()) {
        events.allChangesWanted()
      }
    })
  }

  detach(): void {
    this.stopFollowingCode?.()
  }

  /** Shows the code of the selected change, or describes what the host's code below covers. */
  show(
    listsChanges: boolean,
    comparison: DiagramComparison | null,
    selectedId: () => string | null,
  ): void {
    const id = listsChanges && comparison ? selectedId() : null
    if (id === null || !comparison) {
      this.changeCode.hide()
      this.codeFold.describe(listsChanges ? ALL_CHANGES : WHOLE_FILE)
      this.codeFold.showCodeInPanel(false)
      return
    }
    const shown = this.changeCode.showChange(
      { id, category: this.categoryOf(comparison, id), detail: comparison.detail(id) },
      this.codeFold.codeShown,
    )
    this.codeFold.describe(shown.description)
    this.codeFold.showCodeInPanel(shown.replacesHostCode)
  }

  allowHiding(allowed: boolean): void {
    this.codeFold.allowHiding(allowed)
  }

  private categoryOf(comparison: DiagramComparison, id: string): keyof DiagramDiff {
    return (
      CATEGORIES_BY_PRIORITY.find((category) => comparison.diff[category].includes(id)) ?? 'changed'
    )
  }
}
