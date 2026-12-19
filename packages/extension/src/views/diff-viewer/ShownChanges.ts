import type { DiagramComparison } from '../../notations/Notation'
import type { ChangeControls } from './ChangeControls'
import { ChangeNavigator } from './ChangeNavigator'
import type { DiffSides } from './DiffSides'

/** The changes between both versions: marked on the panes and listed in the change controls. */
export class ShownChanges {
  private shownComparison: DiagramComparison | null = null

  constructor(
    private readonly sides: DiffSides,
    private readonly changeControls: ChangeControls,
  ) {}

  get comparison(): DiagramComparison | null {
    return this.shownComparison
  }

  /** Shows a finished comparison; without one the diff is unavailable, with a missing side it lists nothing. */
  show(comparison: DiagramComparison | null, bothVersionsLoaded: boolean): void {
    if (!comparison) {
      this.changeControls.showDiffUnavailable()
    } else if (bothVersionsLoaded) {
      this.shownComparison = comparison
      this.sides.showDiff(comparison.diff)
      this.refresh()
    } else {
      this.changeControls.clear()
    }
  }

  /** Lists the changes again for the sides that are shown now. */
  refresh(): void {
    if (!this.shownComparison) {
      return
    }
    const diff = this.sides.changesShown(this.shownComparison.diff)
    const viewers = this.sides.shownPanes.map((pane) => pane.viewer)
    this.changeControls.showDiff(diff, ChangeNavigator.forDiff(diff, viewers))
  }
}
