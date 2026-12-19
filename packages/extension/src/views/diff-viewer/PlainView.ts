import type { DiagramDiffer, DiffableViewer } from '../../notations/Notation'
import type { NoticeDetails } from '../../platform/ui/Notice'
import { h } from '../../platform/utils/dom'
import type { DiffNotices } from './DiffNotices'
import { ViewerCanvas } from './ViewerCanvas'

/** The new version of the file on its own, without the diff. */
export class PlainView {
  private readonly canvas = new ViewerCanvas<DiffableViewer>()
  readonly grid = h('div', { class: 'diagit-diff-grid' }, [
    h('div', { class: 'diagit-diff-pane diagit-diff-single' }, [this.canvas.element]),
  ])

  get viewer(): DiffableViewer | null {
    return this.canvas.viewer
  }

  render(
    xml: string | null,
    differ: DiagramDiffer,
    notices: DiffNotices,
  ): Promise<DiffableViewer | null> {
    return this.canvas.render(
      (canvas, source) => differ.createViewer(canvas, source),
      xml,
      'No current model (file deleted).',
      (err) => notices.notRendered('new', err),
    )
  }

  showFailure(failure: NoticeDetails): void {
    this.canvas.showFailure(failure)
  }

  reveal(): void {
    this.canvas.reveal()
  }

  destroy(): void {
    this.canvas.destroy()
  }
}
