import {
  DiffDataError,
  type ChangedFile,
  type DiffFileBlock,
  type DiffSource,
} from '../../git-hosts/DiffSource'
import {
  CODE_HIDDEN_DIFF_PANEL,
  DIFF_ERROR_TAG,
  DIFF_PANEL_TAG,
} from '../../platform/injectedElements'
import type { DiagramDiffer, NotationLookup } from '../../notations/Notation'
import { diffableNotations } from '../../notations/diffableNotations'
import { UnrecognizedFileNotices } from './UnrecognizedFileNotices'
import { DiffPanel } from './DiffPanel'
import { Notice } from '../../platform/ui/Notice'
import type { CodeFold } from '../../platform/ui/CodeFold'
import { CodeVisibility } from '../../platform/ui/CodeVisibility'
import { clipHostFrameCorners } from '../../platform/utils/hostCorner'
import type { HostPage, PanelHandle, ShadowPanel } from '../../platform/page/HostPage'
import { DiagramViewsLocalStorage } from '../../platform/settings/DiagramViewsLocalStorage'
import type { ReportContext } from '../../platform/DiagitRepository'
import { fileLabel } from '../../platform/utils/fileLabel'
import viewerCss from '../../platform/ui/viewer.css?inline'
import diffCss from './diff.css?inline'

const RERUN_DEBOUNCE_MS = 300
const COLLAPSE_DEBOUNCE_MS = 150
const FILE_ROOT_CHANGES: MutationObserverInit = { attributes: true, childList: true, subtree: true }

interface ShownPanel {
  file: ChangedFile
  stopTracking: () => void
}

export class DiffController {
  private readonly mounting = new WeakSet<Element>()
  private readonly erroring = new WeakSet<Element>()
  private readonly shownOnPage = new Map<ShadowPanel<PanelHandle>, ShownPanel>()
  private shownPageKey: string | null = null
  private readonly unrecognizedNotices: UnrecognizedFileNotices

  constructor(
    private readonly page: HostPage,
    private readonly source: DiffSource,
    private readonly reportContext: ReportContext,
    private readonly notations: NotationLookup = diffableNotations,
    private readonly diagramViews: DiagramViewsLocalStorage = new DiagramViewsLocalStorage(),
    private readonly codeVisibility: CodeVisibility = new CodeVisibility(),
  ) {
    this.unrecognizedNotices = new UnrecognizedFileNotices(page, notations, reportContext)
  }

  start(): void {
    const hiddenCodeCss = this.source.hiddenCodeCss(CODE_HIDDEN_DIFF_PANEL)
    void this.runOnceCodeVisibilityStarted(hiddenCodeCss)
  }

  private async runOnceCodeVisibilityStarted(hiddenCodeCss: string): Promise<void> {
    await this.codeVisibility.start(this.page, hiddenCodeCss)
    if (!this.page.isInvalid) {
      this.page.onChange(RERUN_DEBOUNCE_MS, () => void this.run())
      void this.run()
    }
  }

  private async run(): Promise<void> {
    const { location, document } = this.page
    const pageKey = this.source.pageKey(location)
    if (!this.isShowing(pageKey)) {
      this.showPage(pageKey)
    }
    this.releaseDetachedOrReused()
    if (!pageKey) {
      this.unrecognizedNotices.removeAll()
      return
    }
    const blocks = await this.collectBlocks(pageKey)
    if (!blocks || !this.isShowing(pageKey)) {
      return
    }
    this.mountNewBlocks(blocks, pageKey)
    await this.flagUnrecognizedFiles(location, document)
  }

  // The file blocks of the page, or null after the failure was shown or logged.
  private async collectBlocks(pageKey: string): Promise<DiffFileBlock[] | null> {
    const { location, document } = this.page
    try {
      return await this.source.collect(location, document)
    } catch (err) {
      if (!this.isShowing(pageKey)) {
        return null
      }
      if (err instanceof DiffDataError) {
        this.showErrors(err, pageKey)
      } else {
        console.error('[diagit] failed to load diff data', err)
      }
      return null
    }
  }

  private mountNewBlocks(blocks: readonly DiffFileBlock[], pageKey: string): void {
    for (const block of blocks) {
      const differ = this.differFor(block)
      if (!differ || this.wasReplacedByHost(block)) {
        continue
      }
      if (this.mounting.has(block.fileRoot) || this.hasPanel(block)) {
        continue
      }
      block.fileRoot.querySelector(DIFF_ERROR_TAG)?.remove()
      this.mounting.add(block.fileRoot)
      void this.untrackWhenDone(this.mounting, block.fileRoot, this.mount(block, differ, pageKey))
    }
  }

  private async untrackWhenDone(
    tracking: WeakSet<Element>,
    fileRoot: Element,
    work: Promise<unknown>,
  ): Promise<void> {
    try {
      await work
    } finally {
      tracking.delete(fileRoot)
    }
  }

  private async flagUnrecognizedFiles(location: Location, doc: Document): Promise<void> {
    const files = await this.source.unrecognizedFiles(location, doc).catch(() => null)
    if (files) {
      this.unrecognizedNotices.showOnly(files)
    }
  }

  private showErrors(err: DiffDataError, pageKey: string): void {
    for (const file of err.files) {
      const differ = this.differFor(file)
      if (!differ || this.wasReplacedByHost(file)) {
        continue
      }
      if (this.erroring.has(file.fileRoot) || this.hasPanel(file)) {
        continue
      }
      if (file.fileRoot.querySelector(DIFF_ERROR_TAG)) {
        continue
      }
      this.erroring.add(file.fileRoot)
      void this.untrackWhenDone(this.erroring, file.fileRoot, this.mountError(file, err, pageKey))
    }
  }

  private async mountError(file: ChangedFile, err: DiffDataError, pageKey: string) {
    const label = this.labelFor(file)
    const panel = await Notice.mountOn(
      this.page,
      {
        name: DIFF_ERROR_TAG,
        anchor: file.anchor,
        append: file.append,
        css: viewerCss,
        fileLabel: fileLabel(file.path, label),
      },
      err.noticeDetails(label, this.reportContext),
    )
    this.keepOnPage(panel, file, pageKey)
  }

  private async mount(block: DiffFileBlock, differ: DiagramDiffer, pageKey: string): Promise<void> {
    let codeFold: CodeFold | undefined
    let unclipFrame = () => {}
    const panel = await this.page.mountPanel({
      name: DIFF_PANEL_TAG,
      anchor: block.anchor,
      append: block.append,
      css: [differ.css, diffCss].join('\n'),
      render: (container, shadowHost) => {
        unclipFrame = clipHostFrameCorners(shadowHost, block.fileRoot)
        codeFold = this.codeFoldFor(block, pageKey, shadowHost)
        return new DiffPanel({
          differ,
          label: this.labelFor(block),
          filePath: block.path,
          reportContext: this.reportContext,
          loadOld: block.loadOld,
          loadNew: block.loadNew,
          hasNoOldVersion: block.hasNoOldVersion,
          codeFold,
          onRendered: () => void this.diagramViews.save(this.page.location.pathname),
        }).mount(container)
      },
    })
    const stopMirroring = this.mirrorFile(panel, block, codeFold)
    this.keepOnPage(panel, block, pageKey, () => {
      stopMirroring()
      unclipFrame()
    })
  }

  private codeFoldFor(
    file: ChangedFile,
    pageKey: string,
    shadowHost: HTMLElement,
  ): CodeFold | undefined {
    const hostCode = file.hostCode()
    if (hostCode.length === 0) {
      return undefined
    }
    return this.codeVisibility.foldFor({
      key: `${pageKey}\n${file.path}`,
      hostCode,
      isLinked: file.isLinkedFrom(this.page.location.hash ?? ''),
      panel: shadowHost,
    })
  }

  private isShowing(pageKey: string | null): boolean {
    return pageKey === this.shownPageKey
  }

  private showPage(pageKey: string | null): void {
    for (const [shown, { stopTracking }] of this.shownOnPage) {
      this.release(shown, stopTracking)
    }
    this.shownOnPage.clear()
    this.shownPageKey = pageKey
  }

  private releaseDetachedOrReused(): void {
    for (const [shown, { file, stopTracking }] of this.shownOnPage) {
      if (shown.shadowHost.isConnected && !file.showsOtherFile()) {
        continue
      }
      this.shownOnPage.delete(shown)
      this.release(shown, stopTracking)
    }
  }

  private keepOnPage(
    shown: ShadowPanel<PanelHandle>,
    file: ChangedFile,
    pageKey: string,
    stopTracking: () => void = () => {},
  ): void {
    if (this.isShowing(pageKey) && shown.shadowHost.isConnected) {
      this.shownOnPage.set(shown, { file, stopTracking })
    } else {
      this.release(shown, stopTracking)
    }
  }

  private release(shown: ShadowPanel<PanelHandle>, stopTracking: () => void): void {
    stopTracking()
    shown.remove()
  }

  private mirrorFile(
    panel: ShadowPanel<DiffPanel>,
    block: DiffFileBlock,
    codeFold: CodeFold | undefined,
  ): () => void {
    let wasHidden = false
    const sync = () => {
      if (codeFold) {
        codeFold.countReviewComments(block.reviewCommentCount())
      }
      const collapsed = block.isCollapsed()
      panel.shadowHost.toggleAttribute('data-collapsed', collapsed)
      if (!collapsed && wasHidden) {
        panel.mounted?.refit()
      }
      wasHidden = collapsed
    }
    const stopMirroring = this.page.onElementChange(
      block.fileRoot,
      FILE_ROOT_CHANGES,
      COLLAPSE_DEBOUNCE_MS,
      sync,
    )
    sync()
    return stopMirroring
  }

  private labelFor(file: ChangedFile): string {
    return this.notations.detect(file.path)?.descriptor.label ?? 'Diagram'
  }

  private differFor(file: ChangedFile): DiagramDiffer | null {
    return this.notations.detect(file.path)?.differ ?? null
  }

  private wasReplacedByHost(file: ChangedFile): boolean {
    return !file.anchor.isConnected
  }

  private hasPanel(file: ChangedFile): boolean {
    return !!file.fileRoot.querySelector(DIFF_PANEL_TAG)
  }
}
