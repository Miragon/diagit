import type { ChangeDetail, DiagramDiff } from '../../notations/Notation'
import type { CodeDescription } from '../../platform/ui/CodeFold'
import { h } from '../../platform/utils/dom'
import { XmlLineDiff, type XmlLine } from './XmlLineDiff'

export interface SelectedChange {
  id: string
  category: keyof DiagramDiff
  detail: ChangeDetail | null
}

export interface ShownChange {
  description: CodeDescription
  /** Whether the panel shows code of its own in place of the host's: lines, or that there are none. */
  replacesHostCode: boolean
}

const CHANGE_CODE_ID = 'diagit-change-code'

const LEADING_WHITESPACE = /^(\s*)(.*)$/s
const SIGN: Record<XmlLine['kind'], string> = { same: ' ', removed: '−', added: '+' }

/**
 * The lines of the file a selected change is written on, under the diagram, in one column like
 * the diff of a git host: the old and the new line number, unchanged lines, removed lines (−) and
 * added lines (+), and a gap where lines of the file are left out. The fold above names it.
 */
export class ChangeCode {
  private readonly xml = h('div', { class: 'diagit-change-xml' })
  readonly element = h(
    'section',
    { class: 'diagit-change-code', id: CHANGE_CODE_ID, 'aria-label': 'XML of the selected change' },
    [this.xml],
  )
  private readonly lineDiff = new XmlLineDiff()

  constructor() {
    this.hide()
  }

  hide(): void {
    this.element.hidden = true
  }

  /** Writes the lines of the change; they show only while the fold is open. */
  showChange(change: SelectedChange, unfolded: boolean): ShownChange {
    const { detail } = change
    const title = detail?.name || change.id
    const type = detail?.typeLabel ?? ''
    if (change.category === 'moved') {
      this.hide()
      return {
        description: { title, details: [type, 'Only the layout changed'], hasCode: false },
        replacesHostCode: true,
      }
    }
    const lines = detail ? this.lineDiff.lines(detail.before, detail.after) : []
    this.xml.replaceChildren(...this.rows(lines))
    this.element.hidden = !unfolded || lines.length === 0
    const changedCount = lines.filter((line) => line.kind !== 'same').length
    const changedLines = changedCount === 1 ? '1 changed line' : `${changedCount} changed lines`
    return {
      description: { title, details: [type, ...(changedCount ? [changedLines] : [])] },
      replacesHostCode: lines.length > 0,
    }
  }

  private rows(lines: readonly XmlLine[]): HTMLElement[] {
    const digits = Math.max(
      1,
      ...lines.map((line) => String(Math.max(line.oldNumber ?? 0, line.newNumber ?? 0)).length),
    )
    this.xml.style.setProperty('--diagit-xml-digits', `${digits}ch`)
    return lines.flatMap((line) => {
      const row = this.lineRow(line)
      return line.afterGap
        ? [h('div', { class: 'diagit-xml-gap', 'aria-hidden': 'true' }), row]
        : [row]
    })
  }

  /** The indentation is a cell of its own, so a wrapped line goes on under its indentation. */
  private lineRow(line: XmlLine): HTMLElement {
    const [, indentation = '', code = ''] = line.text.match(LEADING_WHITESPACE) ?? []
    return h('div', { class: 'diagit-xml-line', 'data-line': line.kind }, [
      this.numberCell(line.oldNumber, 'Old line'),
      this.numberCell(line.newNumber, 'New line'),
      h('span', { class: 'diagit-xml-sign', 'aria-hidden': 'true', text: SIGN[line.kind] }),
      h('span', { class: 'diagit-xml-indentation', text: indentation }),
      h('span', { class: 'diagit-xml-code' }, this.codeParts(code, line, indentation.length)),
    ])
  }

  /** The code with the part that changed against its paired line marked, like a git host. */
  private codeParts(code: string, line: XmlLine, codeStart: number): (string | HTMLElement)[] {
    const part = line.changedPart
    if (!part) {
      return [code]
    }
    const start = Math.max(part.start - codeStart, 0)
    const end = Math.max(part.end - codeStart, start)
    if (start === end) {
      return [code]
    }
    return [
      code.slice(0, start),
      h('mark', { class: 'diagit-xml-changed-part', text: code.slice(start, end) }),
      code.slice(end),
    ].filter((piece) => piece !== '')
  }

  private numberCell(number: number | undefined, label: string): HTMLElement {
    if (number === undefined) {
      return h('span', { class: 'diagit-xml-number' })
    }
    return h('span', {
      class: 'diagit-xml-number',
      title: `${label} ${number}`,
      text: String(number),
    })
  }
}
