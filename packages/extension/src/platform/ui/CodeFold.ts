import { ChevronDown, ChevronRight, MessageCircle } from 'lucide'
import { h } from '../utils/dom'
import { lucideIcon } from '../utils/lucideIcon'

export interface CodeFoldOptions {
  shown: boolean
  chosenByUser?: boolean
  hideCode(hidden: boolean): void
  toggled?(shown: boolean): void
}

/** What the fold holds, as the row names it: a title and quieter details after it. */
export interface CodeDescription {
  title: string
  details: readonly string[]
  /** False when there is nothing to unfold, e.g. for a change only of the layout. */
  hasCode?: boolean
}

export const WHOLE_FILE: CodeDescription = { title: 'Whole file', details: [] }

/**
 * The row under the diagram that folds the code of the file away or shows it: the host's code
 * under the panel, or the code of a selected change the panel shows itself. The row names what
 * it holds. The code stays shown while hiding is not allowed, e.g. while the panel shows an error
 * instead of a diagram. Diagit itself only ever brings the code back; folding it away is the
 * person's choice or the start they picked.
 */
export class CodeFold {
  private readonly chevron = h('span', { class: 'diagit-code-fold-chevron' })
  private readonly label = h('span', { class: 'diagit-code-fold-label' })
  private readonly action = h('span', { class: 'diagit-code-fold-action' })
  private readonly button = h('button', { class: 'diagit-code-fold-toggle', type: 'button' }, [
    this.chevron,
    this.label,
    this.action,
  ])
  private readonly comments = h('button', {
    class: 'diagit-code-fold-comments',
    type: 'button',
    title: 'Show the code with its review comments',
    hidden: '',
  })
  readonly element = h('div', { class: 'diagit-code-fold' }, [this.button, this.comments])
  private shown: boolean
  private chosenByUser: boolean
  private keptShown = false
  private hidingAllowed = true
  private hasCode = true
  private reviewCommentCount = 0
  private panelShowsCode = false
  private notifiedCodeShown: boolean | null = null
  private controlledElements: Element[] = []
  private readonly listeners = new Set<() => void>()
  private readonly commentListeners = new Set<() => void>()

  constructor(private readonly options: CodeFoldOptions) {
    this.shown = options.shown
    this.chosenByUser = options.chosenByUser ?? false
    this.button.addEventListener('click', () => this.choose(!this.shown))
    this.comments.addEventListener('click', () => this.showComments())
    this.describe(WHOLE_FILE)
  }

  get codeShown(): boolean {
    return this.shown || !this.hidingAllowed
  }

  describe({ title, details, hasCode = true }: CodeDescription): void {
    this.label.replaceChildren(
      h('b', { text: title }),
      ...details
        .filter((detail) => detail !== '')
        .map((detail) => h('span', { class: 'diagit-code-fold-muted', text: detail })),
    )
    this.hasCode = hasCode
    this.apply()
  }

  /** While the panel shows the code of a selected change itself, the host's code steps aside. */
  showCodeInPanel(active: boolean): void {
    if (this.panelShowsCode === active) {
      return
    }
    this.panelShowsCode = active
    this.apply()
  }

  /** Calls `listener` whenever `codeShown` changes. */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Calls `listener` when the person asks for the hidden review comments; they are in the host's code. */
  onCommentsWanted(listener: () => void): () => void {
    this.commentListeners.add(listener)
    return () => this.commentListeners.delete(listener)
  }

  allowHiding(allowed: boolean): void {
    this.hidingAllowed = allowed
    this.apply()
  }

  /** Something on the page needs the code, e.g. a review comment or a link to a line. */
  keepCodeShown(): void {
    this.keptShown = true
    if (!this.chosenByUser) {
      this.shown = true
    }
    this.apply()
  }

  followStart(shown: boolean): void {
    if (this.chosenByUser) {
      return
    }
    this.shown = shown || this.keptShown
    this.apply()
  }

  /** Counts the review comments on the file; a file with comments keeps its code shown. */
  countReviewComments(count: number): void {
    if (count === this.reviewCommentCount) {
      return
    }
    this.reviewCommentCount = count
    if (count > 0) {
      this.keepCodeShown()
    } else {
      this.apply()
    }
  }

  controls(elements: Element[]): void {
    this.controlledElements = elements
    if ('ariaControlsElements' in this.button) {
      this.button.ariaControlsElements = elements
    }
  }

  /** Also controls an element of the panel itself, which `aria-controls` can name by id. */
  alsoControls(element: HTMLElement): void {
    this.button.setAttribute('aria-controls', element.id)
    this.controls([...this.controlledElements, element])
  }

  private choose(shown: boolean): void {
    this.shown = shown
    this.chosenByUser = true
    this.options.toggled?.(this.shown)
    this.apply()
  }

  private showComments(): void {
    if (!this.shown) {
      this.choose(true)
    }
    for (const listener of this.commentListeners) {
      listener()
    }
  }

  private apply(): void {
    this.showFoldState()
    this.showHiddenCommentCount()
    this.options.hideCode(this.hidesHostCode)
    if (this.notifiedCodeShown !== this.codeShown) {
      this.notifiedCodeShown = this.codeShown
      for (const listener of this.listeners) {
        listener()
      }
    }
  }

  /** The row stays in place without its control while there is nothing it may fold. */
  private showFoldState(): void {
    const canFold = this.hasCode && this.hidingAllowed
    this.button.disabled = !canFold
    this.chevron.replaceChildren(lucideIcon(this.shown ? ChevronDown : ChevronRight))
    this.chevron.hidden = !canFold
    if (canFold) {
      this.action.textContent = this.shown ? 'Hide code' : 'Show code'
      this.button.setAttribute('aria-expanded', String(this.shown))
    } else {
      this.action.textContent = ''
      this.button.removeAttribute('aria-expanded')
    }
  }

  /** The host's code hides only while hiding is allowed, so it never hides without the control. */
  private get hidesHostCode(): boolean {
    return this.hidingAllowed && (!this.shown || this.panelShowsCode)
  }

  private showHiddenCommentCount(): void {
    const hiddenCount = this.hidesHostCode ? this.reviewCommentCount : 0
    this.comments.hidden = hiddenCount === 0
    this.comments.replaceChildren(
      lucideIcon(MessageCircle),
      hiddenCount === 1 ? '1 review comment' : `${hiddenCount} review comments`,
    )
  }
}
