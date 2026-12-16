import { Highlighter } from 'lucide'
import { h } from '../../platform/utils/dom'
import { lucideIcon } from '../../platform/utils/lucideIcon'

/** Shows or hides the change markers of a diff panel; the panel's CSS reads `data-diff-markers`. */
export class DiffMarkersToggle {
  readonly element: HTMLButtonElement
  private shown = true

  constructor(private readonly panel: HTMLElement) {
    this.element = h('button', {
      class: 'btn btn-icon diagit-diff-markers-toggle',
      type: 'button',
      'aria-label': 'Show change colours',
      onClick: () => {
        this.shown = !this.shown
        this.render()
      },
    })
    this.element.append(lucideIcon(Highlighter))
    this.render()
  }

  private render(): void {
    this.element.setAttribute('aria-pressed', String(this.shown))
    this.element.title = this.shown ? 'Hide change colours' : 'Show change colours'
    this.panel.dataset.diffMarkers = this.shown ? 'shown' : 'hidden'
  }
}
