import { afterEach, describe, expect, it, vi } from 'vitest'
import { BlobPage } from '../../src/git-hosts/BlobPage'
import { githubHost, gitlabHost } from '../../src/git-hosts/hosts'
import { CodeFold, type CodeFoldOptions } from '../../src/platform/ui/CodeFold'
import { FakeHttpClient } from '../fakes/FakeHttpClient'

const HIDDEN_PANEL = 'diagit-viewer[data-code-hidden]'

afterEach(() => {
  document.head.innerHTML = ''
  document.body.innerHTML = ''
})

function hideWith(css: string, body: string): void {
  document.head.innerHTML = `<style>${css}</style>`
  document.body.innerHTML = body
}

function isDisplayed(selector: string): boolean {
  return getComputedStyle(document.querySelector(selector)!).display !== 'none'
}

const foldButton = (fold: CodeFold) =>
  fold.element.querySelector<HTMLButtonElement>('.diagit-code-fold-toggle')!
const description = (fold: CodeFold) =>
  [...fold.element.querySelector('.diagit-code-fold-label')!.children]
    .map((part) => part.textContent)
    .join(' | ')
const commentChip = (fold: CodeFold) =>
  fold.element.querySelector<HTMLButtonElement>('.diagit-code-fold-comments')!

describe('CodeFold', () => {
  it('starts as asked and folds the code away on a click on the row', () => {
    const hideCode = vi.fn<CodeFoldOptions['hideCode']>()
    const toggled = vi.fn<NonNullable<CodeFoldOptions['toggled']>>()
    const fold = new CodeFold({ shown: true, hideCode, toggled })

    expect(foldButton(fold).getAttribute('aria-expanded')).toBe('true')
    expect(foldButton(fold).textContent).toContain('Hide code')
    expect(hideCode).toHaveBeenLastCalledWith(false)

    foldButton(fold).click()

    expect(foldButton(fold).getAttribute('aria-expanded')).toBe('false')
    expect(foldButton(fold).textContent).toContain('Show code')
    expect(hideCode).toHaveBeenLastCalledWith(true)
    expect(toggled).toHaveBeenLastCalledWith(false)
  })

  it('keeps the code shown and the row in place, without its control, while hiding is not allowed', () => {
    const hideCode = vi.fn<CodeFoldOptions['hideCode']>()
    const fold = new CodeFold({ shown: false, hideCode })
    expect(hideCode).toHaveBeenLastCalledWith(true)

    fold.allowHiding(false)

    expect(hideCode).toHaveBeenLastCalledWith(false)
    expect(fold.codeShown).toBe(true)
    expect(fold.element.hidden).toBe(false)
    expect(foldButton(fold).disabled).toBe(true)
    expect(foldButton(fold).textContent).toBe('Whole file')

    fold.allowHiding(true)

    expect(hideCode).toHaveBeenLastCalledWith(true)
    expect(foldButton(fold).disabled).toBe(false)
  })

  it('keeps the host code while hiding is not allowed, also when the panel shows code', () => {
    const hideCode = vi.fn<NonNullable<CodeFoldOptions['toggled']>>()
    const fold = new CodeFold({ shown: true, hideCode })

    fold.allowHiding(false)
    fold.showCodeInPanel(true)

    expect(hideCode).toHaveBeenLastCalledWith(false)
  })

  it('tells its listeners only when the code is shown or hidden', () => {
    const fold = new CodeFold({ shown: true, hideCode: () => {} })
    const listener = vi.fn<() => void>()
    fold.onChange(listener)

    fold.countReviewComments(2)
    fold.countReviewComments(2)
    fold.showCodeInPanel(true)
    fold.describe({ title: 'Charge card', details: ['Service task'] })
    expect(listener).not.toHaveBeenCalled()

    foldButton(fold).click()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('names what it folds: the whole file until the panel says more', () => {
    const fold = new CodeFold({ shown: false, hideCode: () => {} })
    expect(description(fold)).toBe('Whole file')

    fold.describe({ title: 'Charge card', details: ['Service task', '2 changed lines'] })

    expect(description(fold)).toBe('Charge card | Service task | 2 changed lines')
  })

  it('leaves out details it does not know, e.g. the type of an element without details', () => {
    const fold = new CodeFold({ shown: true, hideCode: () => {} })

    fold.describe({ title: 'Task_9', details: ['', 'Only the layout changed'], hasCode: false })

    expect(description(fold)).toBe('Task_9 | Only the layout changed')
  })

  it('has nothing to unfold for a change without code of its own', () => {
    const fold = new CodeFold({ shown: true, hideCode: () => {} })

    fold.describe({
      title: 'Done',
      details: ['End event', 'Only the layout changed'],
      hasCode: false,
    })

    expect(foldButton(fold).disabled).toBe(true)
    expect(foldButton(fold).hasAttribute('aria-expanded')).toBe(false)
    expect(foldButton(fold).textContent).not.toContain('code')
  })

  it('points to the review comments the folded code hides and unfolds the file on a click', () => {
    const toggled = vi.fn<NonNullable<CodeFoldOptions['toggled']>>()
    const fold = new CodeFold({ shown: false, hideCode: () => {}, toggled })
    const wanted = vi.fn<() => void>()
    fold.onCommentsWanted(wanted)
    fold.countReviewComments(1)
    expect(commentChip(fold).hidden).toBe(true)

    foldButton(fold).click()
    expect(commentChip(fold).hidden).toBe(false)
    expect(commentChip(fold).textContent).toBe('1 review comment')

    commentChip(fold).click()

    expect(fold.codeShown).toBe(true)
    expect(toggled).toHaveBeenLastCalledWith(true)
    expect(wanted).toHaveBeenCalledTimes(1)
  })

  it('counts the comments also while the panel shows the code of one change instead', () => {
    const fold = new CodeFold({ shown: true, hideCode: () => {} })
    fold.countReviewComments(3)
    expect(commentChip(fold).hidden).toBe(true)

    fold.showCodeInPanel(true)

    expect(commentChip(fold).hidden).toBe(false)
    expect(commentChip(fold).textContent).toBe('3 review comments')
  })
})

describe('BlobPage.hiddenCodeCss', () => {
  it('hides the code container of a GitHub file but not the header in front of it', () => {
    hideWith(
      githubHost.blobPage.hiddenCodeCss(HIDDEN_PANEL),
      `<diagit-viewer data-code-hidden></diagit-viewer>
       <section>
         <div class="file-header">order.bpmn</div>
         <div class="code-blob"><textarea id="read-only-cursor-text-area"></textarea></div>
         <div data-testid="code-lines-container"></div>
       </section>`,
    )

    expect(isDisplayed('.file-header')).toBe(true)
    expect(isDisplayed('.code-blob')).toBe(false)
    expect(isDisplayed('[data-testid="code-lines-container"]')).toBe(false)
  })

  it('hides only the code inside the GitLab file holder', () => {
    hideWith(
      gitlabHost.blobPage.hiddenCodeCss(HIDDEN_PANEL),
      `<diagit-viewer data-code-hidden></diagit-viewer>
       <div class="file-holder">
         <div class="js-file-title">order.bpmn</div>
         <div class="blob-viewer"></div>
       </div>`,
    )

    expect(isDisplayed('.js-file-title')).toBe(true)
    expect(isDisplayed('.blob-viewer')).toBe(false)
  })

  it('hides the code itself when no ancestor matched the climb', () => {
    const blobPage = new BlobPage(
      { blobSegment: '/blob/', rawSegment: '/raw/', contentSelectors: ['.code'], insertClimb: 'x' },
      new FakeHttpClient(),
    )
    hideWith(
      blobPage.hiddenCodeCss(HIDDEN_PANEL),
      '<diagit-viewer data-code-hidden></diagit-viewer><pre class="code"></pre>',
    )

    expect(isDisplayed('.code')).toBe(false)
  })

  it('shows the code again once the panel no longer asks to hide it', () => {
    hideWith(
      githubHost.blobPage.hiddenCodeCss(HIDDEN_PANEL),
      `<diagit-viewer></diagit-viewer>
       <section><div data-testid="code-lines-container"></div></section>`,
    )

    expect(isDisplayed('[data-testid="code-lines-container"]')).toBe(true)
  })
})
