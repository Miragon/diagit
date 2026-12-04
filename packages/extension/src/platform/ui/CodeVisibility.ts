import { CODE_HIDDEN_ATTRIBUTE } from '../injectedElements'
import type { HostPage } from '../page/HostPage'
import { CodeStartSetting, type CodeStart } from '../settings/CodeStartSetting'
import { CodeFold } from './CodeFold'

export interface FileCode {
  /** Identifies the file while the page is open, so a choice survives a remount by the host. */
  key: string
  hostCode: Element[]
  isLinked: boolean
  /** Diagit's own panel above the code, marked while the code under it is hidden. */
  panel: HTMLElement
}

/**
 * Whether the code under each panel of a page shows: the start from the options page, the
 * person's choice per file while the page is open, and the files that must keep their code.
 */
export class CodeVisibility {
  private startsShown = true
  private readonly choices = new Map<string, boolean>()
  /** The newest fold per file: a remount replaces the fold of the panel before. */
  private readonly openFolds = new Map<string, CodeFold>()

  constructor(private readonly setting: CodeStartSetting = new CodeStartSetting()) {}

  /**
   * Adds the page's rule that hides the code under a marked panel, reads the start and follows
   * it on open panels until the page is invalidated.
   */
  async start(page: HostPage, hiddenCodeCss: string): Promise<void> {
    page.addDocumentStyle(hiddenCodeCss)
    const stopFollowing = await this.setting.follow((start) => this.follow(start))
    if (page.isInvalid) {
      stopFollowing()
    } else {
      page.onInvalidated(stopFollowing)
    }
  }

  foldFor(file: FileCode): CodeFold {
    const choice = this.choices.get(file.key)
    const fold = new CodeFold({
      shown: choice ?? this.startsShown,
      chosenByUser: choice !== undefined,
      hideCode: (hidden) => file.panel.toggleAttribute(CODE_HIDDEN_ATTRIBUTE, hidden),
      toggled: (shown) => this.choices.set(file.key, shown),
    })
    if (file.isLinked) {
      fold.keepCodeShown()
    }
    fold.controls(file.hostCode)
    this.openFolds.set(file.key, fold)
    return fold
  }

  private follow(start: CodeStart): void {
    this.startsShown = start === 'shown'
    for (const [key, fold] of this.openFolds) {
      if (fold.element.isConnected) {
        fold.followStart(this.startsShown)
      } else {
        this.openFolds.delete(key)
      }
    }
  }
}
