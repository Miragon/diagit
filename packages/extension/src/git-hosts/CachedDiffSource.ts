import { notationDetector, type NotationDetector } from '../notations/NotationDetector'
import { errorMessage } from '../platform/utils/errorMessage'
import type { FileHeaderLocator, VisibleFileHeader } from './FileHeaderLocator'
import {
  DiffDataError,
  type ChangedFile,
  type DiffFileBlock,
  type DiffLoaders,
  type DiffPage,
  type DiffSource,
} from './DiffSource'
import type { PageUrl } from './GitHost'

const RELOAD_AFTER_MS = 60_000

interface LoadTimes {
  loadedAt: number | null
  failedAt: number | null
}

interface CachedLoad<Data> {
  key: string
  promise: Promise<Data>
  times: LoadTimes
}

export class CachedDiffSource<Page extends { key: string }, Data> implements DiffSource {
  private cached: CachedLoad<Data> | null = null

  constructor(
    private readonly page: DiffPage<Page, Data>,
    private readonly fileHeaders: FileHeaderLocator,
    private readonly now: () => number = () => Date.now(),
    private readonly notations: NotationDetector = notationDetector,
  ) {}

  hiddenCodeCss(hiddenPanel: string): string {
    return this.page.hiddenCodeCss(hiddenPanel)
  }

  pageKey(location: PageUrl): string | null {
    return this.page.identify(location)?.key ?? null
  }

  async collect(location: PageUrl, doc: Document): Promise<DiffFileBlock[]> {
    const page = this.page.identify(location)
    if (!page) {
      return []
    }
    const files = this.page.scan(doc)
    if (files.length === 0) {
      return []
    }
    const data = await this.dataFor(location, page, files)
    return files.map((file) => ({ ...file, ...this.page.loaders(location, file.path, data) }))
  }

  async loadersFor(location: PageUrl, path: string): Promise<DiffLoaders | null> {
    const page = this.page.identify(location)
    if (!page) {
      return null
    }
    const data = await this.dataFor(location, page, [])
    if (!this.page.changedPaths(data).includes(path)) {
      return null
    }
    return this.page.loaders(location, path, data)
  }

  async unrecognizedFiles(location: PageUrl, doc: Document): Promise<VisibleFileHeader[]> {
    const page = this.page.identify(location)
    if (!page || !this.page.showsDiffs(location)) {
      return []
    }
    const cached = this.cachedFor(page)
    if (cached?.times.failedAt != null) {
      return []
    }
    const recognizedPaths = new Set(this.page.recognizedPaths(doc))
    if (!cached && recognizedPaths.size === 0 && !this.fileHeaders.mentionsDiagram(doc)) {
      return []
    }
    const missedPaths = this.page
      .changedPaths(await this.load(location, page))
      .filter((path) => this.notations.isDiffable(path) && !recognizedPaths.has(path))
    return this.fileHeaders.findVisible(doc, missedPaths)
  }

  private async dataFor(location: PageUrl, page: Page, files: ChangedFile[]): Promise<Data> {
    try {
      return await this.load(location, page)
    } catch (err) {
      const help = await this.page.errorHelp(location, err)
      throw new DiffDataError(errorMessage(err), help, files)
    }
  }

  private cachedFor(page: Page): CachedLoad<Data> | null {
    return this.cached?.key === page.key ? this.cached : null
  }

  private load(location: PageUrl, page: Page): Promise<Data> {
    const cached = this.cachedFor(page)
    if (cached && !this.isStale(cached)) {
      return cached.promise
    }
    const times: LoadTimes = { loadedAt: null, failedAt: null }
    const entry: CachedLoad<Data> = {
      key: page.key,
      times,
      promise: this.loadAndStamp(location, page, times),
    }
    this.cached = entry
    return entry.promise
  }

  private async loadAndStamp(location: PageUrl, page: Page, times: LoadTimes): Promise<Data> {
    try {
      const data = await this.page.load(location, page)
      times.loadedAt = this.now()
      return data
    } catch (err) {
      times.failedAt = this.now()
      throw err
    }
  }

  private isStale(entry: CachedLoad<Data>): boolean {
    const settledAt = entry.times.failedAt ?? entry.times.loadedAt
    return settledAt != null && this.now() - settledAt >= RELOAD_AFTER_MS
  }
}
