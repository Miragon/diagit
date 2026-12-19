import type { DiagramDiffer, DiffableViewer } from '../../notations/Notation'
import type { DiffLoaders } from '../../git-hosts/DiffSource'
import type { PanelHandle } from '../../platform/page/HostPage'
import type { ReportContext } from '../../platform/DiagitRepository'
import { h } from '../../platform/utils/dom'
import { enableFocusZoom } from '../../platform/utils/focusZoom'
import { filePathLabel } from '../../platform/utils/fileLabel'
import { detectHostTheme } from '../../platform/utils/hostTheme'
import { ZoomControls, type Zoomable } from '../../platform/ui/ZoomControls'
import { AutoFit } from '../../platform/ui/AutoFit'
import type { CodeFold } from '../../platform/ui/CodeFold'
import { ChangeCodeLink } from './ChangeCodeLink'
import { DiffMarkersToggle } from './DiffMarkersToggle'
import { ChangeControls } from './ChangeControls'
import { DiffNotices } from './DiffNotices'
import { DiffSides } from './DiffSides'
import { ModelVersions } from './ModelVersions'
import { NearViewport } from './NearViewport'
import { PlainView } from './PlainView'
import { ShownChanges } from './ShownChanges'
import { ViewSwitch, type ModelView } from './ViewSwitch'

export interface DiffPanelOptions extends DiffLoaders {
  differ: DiagramDiffer
  label: string
  filePath: string
  reportContext: ReportContext
  codeFold?: CodeFold
  onRendered?: () => void
  onOwnPage?: boolean
}

export class DiffPanel implements PanelHandle, Zoomable {
  private readonly sides = new DiffSides(() => this.sidesChanged())
  private readonly oldPane = this.sides.oldPane
  private readonly newPane = this.sides.newPane
  private readonly plainView = new PlainView()
  private readonly viewSwitch = new ViewSwitch()
  private readonly changeControls = new ChangeControls({
    steppedToChange: () => {
      this.autoFit?.userMovedView()
      this.showChangeCode()
    },
    showedAll: () => {
      this.autoFit?.fit()
      this.showChangeCode()
    },
  })
  private readonly changes = new ShownChanges(this.sides, this.changeControls)
  private readonly zoomControls = new ZoomControls(this, (view) => {
    if (!this.destroyed) {
      this.sides.followPanelView(view)
      this.fit()
    }
  })
  private readonly diffGrid = h('div', { class: 'diagit-diff-grid' }, this.sides.elements)
  private readonly diagramArea = h('div', { class: 'diagit-diff-area' }, [
    this.diffGrid,
    this.plainView.grid,
    this.zoomControls.element,
  ])
  private readonly root = h('div', { class: 'diagit-wrap diagit-diff-root' }, [
    h('div', { class: 'diagit-toolbar' }, [this.viewSwitch.element, this.changeControls.element]),
    this.diagramArea,
  ])
  private readonly diffMarkersToggle = new DiffMarkersToggle(this.root)
  private readonly nearViewport = new NearViewport(this.root)
  private readonly codeLink: ChangeCodeLink | null
  private modelView: ModelView
  private viewPickedByUser = false
  private versions: ModelVersions | null = null
  private plainRendered = false
  private diffRendered = false
  private interactive = false
  private destroyed = false
  private autoFit: AutoFit | null = null
  private detachFocusZoom: (() => void) | null = null
  private stopTrackingZoom: (() => void) | null = null
  private readonly finishedViews = new Set<ModelView>()

  private readonly notices: DiffNotices

  constructor(private readonly options: DiffPanelOptions) {
    this.notices = new DiffNotices(options.label, options.reportContext)
    this.modelView = options.hasNoOldVersion ? 'plain' : 'diff'
    this.changeControls.element.before(filePathLabel(options.filePath))
    this.codeLink = options.codeFold ? this.linkCode(options.codeFold) : null
    if (options.onOwnPage) {
      this.zoomControls.allowFullScreen(this.root)
    } else {
      this.zoomControls.allowExpanding(this.root)
    }
    this.zoomControls.addControl(this.diffMarkersToggle.element)
    this.zoomControls.leaveRoomForBpmnIoLogo(options.differ.showsBpmnIoLogo)
    const largerView = this.zoomControls.largerView
    if (largerView) {
      this.sides.offerEnlarging(largerView, () => this.zoomControls.enlarge())
    }
  }

  mount(container: HTMLElement): this {
    container.append(this.root)
    this.root.dataset.cdTheme = detectHostTheme(this.root)
    this.viewSwitch.onPick((view) => this.pick(view))
    this.changeControls.showLoading()
    this.show(this.modelView)
    this.autoFit = new AutoFit(this.diagramArea, () => this.visibleViewers())
    this.detachFocusZoom = enableFocusZoom(this.diagramArea, (active) => {
      this.interactive = active
      this.applyInteractive()
    })
    this.nearViewport.once(() => void this.load())
    return this
  }

  private linkCode(codeFold: CodeFold): ChangeCodeLink {
    const link = new ChangeCodeLink(codeFold)
    link.attach(this.root, {
      codeChanged: () => this.showChangeCode(),
      allChangesWanted: () => this.changeControls.showAll(),
      isEnlarged: () => this.zoomControls.isEnlarged,
    })
    return link
  }

  refit(): void {
    this.fit()
  }

  fit(): void {
    this.autoFit?.fit()
  }

  zoomBy(factor: number): void {
    this.autoFit?.userMovedView()
    for (const viewer of this.visibleViewers()) {
      viewer?.zoomBy(factor)
    }
  }

  resetZoom(): void {
    this.autoFit?.userMovedView()
    for (const viewer of this.visibleViewers()) {
      ZoomControls.resetZoomOf(viewer)
    }
  }

  destroy(): void {
    this.destroyed = true
    this.codeLink?.detach()
    this.stopTrackingZoom?.()
    this.stopTrackingZoom = null
    this.detachFocusZoom?.()
    this.autoFit?.stop()
    this.autoFit = null
    this.nearViewport.stop()
    this.destroyViewers()
    this.zoomControls.collapse()
    this.root.remove()
  }

  private sidesChanged(): void {
    if (this.destroyed) {
      return
    }
    this.changes.refresh()
    this.showChangeCode()
    if (this.modelView === 'diff') {
      this.fit()
      this.trackZoomLevel()
    }
    this.allowHidingCodeWhileDiagramShows()
  }

  private pick(view: ModelView): void {
    this.viewPickedByUser = true
    this.show(view)
  }

  private show(view: ModelView): void {
    this.modelView = view
    const isDiff = view === 'diff'
    this.diffGrid.style.display = isDiff ? '' : 'none'
    this.plainView.grid.style.display = isDiff ? 'none' : ''
    this.changeControls.element.style.display = isDiff ? '' : 'none'
    this.diffMarkersToggle.element.hidden = !isDiff
    this.viewSwitch.select(view)
    if (isDiff) {
      void this.ensureDiffRendered()
    } else {
      void this.ensurePlainRendered()
    }
    this.fit()
    this.trackZoomLevel()
    this.allowHidingCodeWhileDiagramShows()
    this.showChangeCode()
  }

  private showChangeCode(): void {
    const listsChanges =
      this.modelView === 'diff' &&
      (this.changes.comparison !== null || !this.finishedViews.has('diff'))
    this.codeLink?.show(listsChanges, this.changes.comparison, () => this.changeControls.selectedId)
  }

  private allowHidingCodeWhileDiagramShows(): void {
    const stillLoading = !this.finishedViews.has(this.modelView)
    const showsDiagram = this.visibleViewers().some((viewer) => viewer !== null)
    this.codeLink?.allowHiding(stillLoading || showsDiagram)
  }

  private trackZoomLevel(): void {
    this.stopTrackingZoom?.()
    const viewer = this.modelView === 'diff' ? this.sides.leadingViewer : this.plainView.viewer
    this.stopTrackingZoom = this.zoomControls.follow(viewer, this.finishedViews.has(this.modelView))
  }

  private visibleViewers(): (DiffableViewer | null)[] {
    return this.modelView === 'diff'
      ? this.sides.shownPanes.map((pane) => pane.viewer)
      : [this.plainView.viewer]
  }

  private applyInteractive(): void {
    for (const viewer of [this.oldPane.viewer, this.newPane.viewer, this.plainView.viewer]) {
      viewer?.setInteractive(this.interactive)
    }
  }

  private async load(): Promise<void> {
    const versions = await ModelVersions.load(this.options)
    if (this.destroyed) {
      return
    }
    this.versions = versions
    const fallsBackToPlain = !this.viewPickedByUser && !versions.bothLoaded && !versions.fileDeleted
    this.show(fallsBackToPlain ? 'plain' : this.modelView)
  }

  private async ensureDiffRendered(): Promise<void> {
    if (this.diffRendered || this.destroyed || !this.versions) {
      return
    }
    this.diffRendered = true
    const { versions } = this
    const [, , comparison] = await Promise.all([
      this.oldPane.renderVersion(versions.base, this.options.differ, 'not in source', this.notices),
      this.newPane.renderVersion(versions.head, this.options.differ, 'deleted', this.notices),
      versions.compare(this.options.differ),
    ])
    if (this.destroyed) {
      this.destroyViewers()
      return
    }
    this.applyInteractive()
    if (this.oldPane.viewer || this.newPane.viewer) {
      this.options.onRendered?.()
    }
    this.changes.show(comparison, versions.bothLoaded)
    this.revealDiff()
  }

  private revealDiff(): void {
    this.sides.reveal()
    this.finishedViews.add('diff')
    if (this.modelView === 'diff') {
      this.fit()
      this.trackZoomLevel()
    }
    this.allowHidingCodeWhileDiagramShows()
    this.showChangeCode()
  }

  private async ensurePlainRendered(): Promise<void> {
    if (this.plainRendered || this.destroyed || !this.versions) {
      return
    }
    this.plainRendered = true
    const { head } = this.versions
    if (head.status === 'rejected') {
      this.plainView.showFailure(this.notices.notLoaded('new', head.reason))
      this.finishedViews.add('plain')
      this.allowHidingCodeWhileDiagramShows()
      return
    }
    const viewer = await this.plainView.render(head.value, this.options.differ, this.notices)
    if (this.destroyed) {
      this.plainView.destroy()
      return
    }
    this.plainView.reveal()
    this.finishedViews.add('plain')
    this.applyInteractive()
    if (viewer) {
      this.options.onRendered?.()
    }
    if (this.modelView === 'plain') {
      viewer?.fit()
      this.trackZoomLevel()
    }
    this.allowHidingCodeWhileDiagramShows()
  }

  private destroyViewers(): void {
    this.sides.destroy()
    this.plainView.destroy()
  }
}
