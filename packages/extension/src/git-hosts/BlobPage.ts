import type { HttpClient } from '../platform/messaging/HttpClient'
import { notationDetector, type NotationDetector } from '../notations/NotationDetector'
import type { BlobScriptGroup } from '../notations/NotationDescriptor'

export interface BlobPageConfig {
  blobSegment: string
  rawSegment: string
  contentSelectors: string[]
  insertClimb: string | string[]
}

const LEADING_REF_SEGMENT = /^[^/]+\//
const LINE_LINK = /^#L\d+/

export class BlobPage {
  constructor(
    private readonly config: BlobPageConfig,
    private readonly http: HttpClient,
    private readonly notations: NotationDetector = notationDetector,
  ) {}

  private get insertClimbs(): string[] {
    const { insertClimb } = this.config
    return Array.isArray(insertClimb) ? insertClimb : [insertClimb]
  }

  isBlob(location: Pick<Location, 'pathname'>): boolean {
    return location.pathname.includes(this.config.blobSegment)
  }

  rendersWith(location: Pick<Location, 'pathname'>, group: BlobScriptGroup): boolean {
    return this.isBlob(location) && this.notations.detect(location.pathname)?.scriptGroup === group
  }

  /** Whether a URL hash links to a line of the file, which then keeps its code shown. */
  isLinkedFrom(hash: string): boolean {
    return LINE_LINK.test(hash)
  }

  rawUrl(location: Location): string {
    const rawPath = location.pathname.replace(this.config.blobSegment, this.config.rawSegment)
    return location.origin + rawPath + location.search
  }

  filePath(location: Location): string {
    const [path] = location.pathname.split(this.config.blobSegment).slice(1)
    if (!path) {
      return location.pathname
    }
    return decodeURIComponent(path.replace(LEADING_REF_SEGMENT, ''))
  }

  fileLoader(location: Location): () => Promise<string> {
    const rawUrl = this.rawUrl(location)
    return () => this.http.fetchText(rawUrl)
  }

  findInsertAnchor(doc: Document): HTMLElement | null {
    const code = this.findCode(doc)
    if (!code) {
      return null
    }
    for (const climb of this.insertClimbs) {
      const ancestor = code.closest<HTMLElement>(climb)
      if (ancestor) {
        return ancestor
      }
    }
    return code
  }

  /**
   * Hides the code that follows a panel matching `hiddenPanel`. Inside the anchor only the
   * children that hold the code are hidden, so a file header there stays.
   */
  hiddenCodeCss(hiddenPanel: string): string {
    const code = this.config.contentSelectors.join(', ')
    const codeInsideAnchor = this.insertClimbs.map(
      (climb) => `${hiddenPanel} + ${climb} > :is(${code}, :has(${code}))`,
    )
    const codeAsAnchor = `${hiddenPanel} + :is(${code})`
    return `${[...codeInsideAnchor, codeAsAnchor].join(',\n')} {\n  display: none !important;\n}`
  }

  /** The host's code of the file, which a panel can hide. */
  hostCode(doc: Document): HTMLElement[] {
    const code = this.findCode(doc)
    return code ? [code] : []
  }

  private findCode(doc: Document): HTMLElement | null {
    for (const selector of this.config.contentSelectors) {
      const el = doc.querySelector<HTMLElement>(selector)
      if (el) {
        return el
      }
    }
    return null
  }
}
