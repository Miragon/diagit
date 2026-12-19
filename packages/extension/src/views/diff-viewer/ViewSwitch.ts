import { h } from '../../platform/utils/dom'

export type ModelView = 'plain' | 'diff'

/** The Plain and Diff buttons above a diff panel. */
export class ViewSwitch {
  private readonly plainButton = ViewSwitch.button('Plain')
  private readonly diffButton = ViewSwitch.button('Diff')
  readonly element = h('div', { class: 'diagit-segmented', role: 'group', 'aria-label': 'View' }, [
    this.plainButton,
    this.diffButton,
  ])

  onPick(pick: (view: ModelView) => void): void {
    this.plainButton.addEventListener('click', () => pick('plain'))
    this.diffButton.addEventListener('click', () => pick('diff'))
  }

  select(view: ModelView): void {
    this.diffButton.setAttribute('aria-pressed', String(view === 'diff'))
    this.plainButton.setAttribute('aria-pressed', String(view === 'plain'))
  }

  private static button(text: string): HTMLButtonElement {
    return h('button', { type: 'button', text })
  }
}
