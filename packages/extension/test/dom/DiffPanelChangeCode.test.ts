import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChangeDetail, DiagramDiff } from '../../src/notations/Notation'
import { CodeFold } from '../../src/platform/ui/CodeFold'
import { DiffPanel } from '../../src/views/diff-viewer/DiffPanel'
import { FakeDiffer } from '../fakes/FakeDiffer'
import { FakeIntersectionObserver } from '../fakes/FakeIntersectionObserver'
import { FAKE_REPORT_CONTEXT } from '../fakes/fakeReportContext'

const DIFF: DiagramDiff = { added: ['Task_new'], removed: [], changed: ['Task_1'], moved: ['End'] }

const numberedFrom = (first: number, ...texts: string[]) =>
  texts.map((text, index) => ({ number: first + index, text }))

const DETAILS: Record<string, ChangeDetail> = {
  Task_1: {
    typeLabel: 'Service task',
    name: 'Charge card',
    before: numberedFrom(
      9,
      '    <bpmn:serviceTask id="Task_1">',
      '      <zeebe:taskDefinition type="a" />',
      '    </bpmn:serviceTask>',
    ),
    after: [
      ...numberedFrom(3, '  <bpmn:message id="Message_1" />'),
      ...numberedFrom(
        10,
        '    <bpmn:serviceTask id="Task_1">',
        '      <zeebe:taskDefinition type="b" />',
        '    </bpmn:serviceTask>',
      ),
    ],
  },
  Task_new: {
    typeLabel: 'User task',
    name: null,
    before: null,
    after: numberedFrom(12, '<bpmn:userTask id="Task_new" />'),
  },
  End: {
    typeLabel: 'End event',
    name: 'Done',
    before: numberedFrom(1, '<end />'),
    after: numberedFrom(1, '<end />'),
  },
}

let panel: DiffPanel | null = null
let hostCodeHidden = false

function mounted(): { container: HTMLElement; codeFold: CodeFold } {
  const codeFold = new CodeFold({
    shown: true,
    hideCode: (hidden) => {
      hostCodeHidden = hidden
    },
  })
  const container = document.createElement('div')
  document.body.append(container)
  panel = new DiffPanel({
    differ: new FakeDiffer(DIFF, ['Task_1', 'Task_new', 'End'], DETAILS),
    loadOld: async () => '<old/>',
    loadNew: async () => '<new/>',
    label: 'BPMN',
    filePath: 'flows/order.bpmn',
    reportContext: FAKE_REPORT_CONTEXT,
    codeFold,
  }).mount(container)
  FakeIntersectionObserver.bringNear()
  return { container, codeFold }
}

const foldRow = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('.diagit-code-fold')!
const foldButton = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('.diagit-code-fold-toggle')!
const changeCode = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('.diagit-change-code')!
const xml = (container: HTMLElement) => container.querySelector<HTMLElement>('.diagit-change-xml')!
const lines = (container: HTMLElement) =>
  [...xml(container).querySelectorAll<HTMLElement>('.diagit-xml-line')].map(
    (line) =>
      `${line.dataset.line}:${line.querySelector('.diagit-xml-indentation')!.textContent}${line.querySelector('.diagit-xml-code')!.textContent}`,
  )
const numbers = (container: HTMLElement) =>
  [...xml(container).querySelectorAll<HTMLElement>('.diagit-xml-line, .diagit-xml-gap')].map(
    (row) =>
      row.classList.contains('diagit-xml-gap')
        ? 'gap'
        : [...row.querySelectorAll('.diagit-xml-number')].map((cell) => cell.textContent).join('|'),
  )
const next = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>('button[aria-label="Next change"]')!.click()
const accessibleName = (part: Element) => part.getAttribute('aria-label') ?? part.textContent
const rowText = (container: HTMLElement) =>
  [...container.querySelector('.diagit-code-fold-label')!.children]
    .map((part) => part.textContent)
    .join(' | ')

async function loaded(): Promise<{ container: HTMLElement; codeFold: CodeFold }> {
  const mount = mounted()
  await vi.waitFor(() =>
    expect(
      mount.container.querySelector<HTMLButtonElement>('button[aria-label="Next change"]')
        ?.disabled,
    ).toBe(false),
  )
  return mount
}

beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
  hostCodeHidden = false
})

afterEach(() => {
  panel?.destroy()
  panel = null
  document.body.innerHTML = ''
  FakeIntersectionObserver.reset()
  vi.unstubAllGlobals()
})

describe('DiffPanel: the code of the selected change', () => {
  it('keeps the place of the bar while the diagrams load, so the page does not jump', () => {
    const { container } = mounted()

    expect(rowText(container)).toBe('All changes | Whole file')
  })

  it('names the whole file when the changes cannot be computed', async () => {
    const differ = new FakeDiffer(DIFF, [], DETAILS)
    vi.spyOn(differ, 'compare').mockRejectedValue(new Error('unsupported element'))
    const container = document.createElement('div')
    document.body.append(container)
    panel = new DiffPanel({
      differ,
      loadOld: async () => '<old/>',
      loadNew: async () => '<new/>',
      label: 'BPMN',
      filePath: 'flows/order.bpmn',
      reportContext: FAKE_REPORT_CONTEXT,
      codeFold: new CodeFold({ shown: true, hideCode: () => {} }),
    }).mount(container)
    FakeIntersectionObserver.bringNear()

    await vi.waitFor(() => expect(rowText(container)).toBe('Whole file'))
    expect(changeCode(container).hidden).toBe(true)
  })

  it('names the whole file under the diagram while no change is selected', async () => {
    const { container } = await loaded()

    expect(rowText(container)).toBe('All changes | Whole file')
    expect(changeCode(container).hidden).toBe(true)
    expect(hostCodeHidden).toBe(false)
  })

  it('shows only the XML of a selected change, before and after, instead of the host code', async () => {
    const { container } = await loaded()

    next(container)
    next(container)

    expect(rowText(container)).toBe('Charge card | Service task | 3 changed lines')
    expect(lines(container)).toEqual([
      'added:  <bpmn:message id="Message_1" />',
      'same:    <bpmn:serviceTask id="Task_1">',
      'removed:      <zeebe:taskDefinition type="a" />',
      'added:      <zeebe:taskDefinition type="b" />',
      'same:    </bpmn:serviceTask>',
    ])
    expect(hostCodeHidden).toBe(true)
    expect(foldButton(container).getAttribute('aria-expanded')).toBe('true')
    expect(foldButton(container).getAttribute('aria-controls')).toBe(changeCode(container).id)
  })

  it('shows an added element as added lines, named by its id', async () => {
    const { container } = await loaded()

    next(container)

    expect(rowText(container)).toBe('Task_new | User task | 1 changed line')
    expect(lines(container)).toEqual(['added:<bpmn:userTask id="Task_new" />'])
  })

  it('numbers each line in the old and the new file and marks the lines left out', async () => {
    const { container } = await loaded()

    next(container)
    next(container)

    expect(numbers(container)).toEqual(['|3', 'gap', '9|10', '10|', '|11', '11|12'])
  })

  it('marks the part of a replaced line that changed', async () => {
    const { container } = await loaded()

    next(container)
    next(container)

    expect(
      [...xml(container).querySelectorAll('.diagit-xml-changed-part')].map(
        (mark) => mark.textContent,
      ),
    ).toEqual(['a', 'b'])
  })

  it('keeps the indentation of a line apart from its code, so a wrapped line stays under it', async () => {
    const { container } = await loaded()

    next(container)
    next(container)

    const removed = xml(container).querySelector('[data-line="removed"]')!
    expect(removed.querySelector('.diagit-xml-indentation')!.textContent).toBe('      ')
    expect(removed.querySelector('.diagit-xml-code')!.textContent).toBe(
      '<zeebe:taskDefinition type="a" />',
    )
  })

  it('says only the layout changed for a moved element', async () => {
    const { container } = await loaded()

    next(container)
    next(container)
    next(container)

    expect(rowText(container)).toBe('Done | End event | Only the layout changed')
    expect(changeCode(container).hidden).toBe(true)
    expect(foldButton(container).disabled).toBe(true)
    expect(hostCodeHidden).toBe(true)
  })

  it('goes back to the whole file on Esc and on the overview stop of the arrows', async () => {
    const { container } = await loaded()
    next(container)

    container
      .querySelector('.diagit-diff-root')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))

    expect(rowText(container)).toBe('All changes | Whole file')
    expect(hostCodeHidden).toBe(false)

    next(container)
    next(container)
    next(container)
    next(container)

    expect(rowText(container)).toBe('All changes | Whole file')
  })

  it('keeps naming the selected change while its code is folded away', async () => {
    const { container } = await loaded()
    next(container)

    foldButton(container).click()

    expect(rowText(container)).toBe('Task_new | User task | 1 changed line')
    expect(changeCode(container).hidden).toBe(true)
    expect(hostCodeHidden).toBe(true)

    foldButton(container).click()

    expect(changeCode(container).hidden).toBe(false)
  })

  it('keeps the fold as it is while stepping, swapping the code of each change', async () => {
    const { container } = await loaded()
    foldButton(container).click()
    next(container)

    expect(changeCode(container).hidden).toBe(true)

    foldButton(container).click()
    next(container)

    expect(foldButton(container).getAttribute('aria-expanded')).toBe('true')
    expect(rowText(container)).toBe('Charge card | Service task | 3 changed lines')
    expect(changeCode(container).hidden).toBe(false)
  })

  it('names the whole file in Plain', async () => {
    const { container } = await loaded()

    const plain = [...container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Plain',
    )
    plain!.click()

    expect(rowText(container)).toBe('Whole file')
    expect(changeCode(container).hidden).toBe(true)
    expect(hostCodeHidden).toBe(false)
  })

  it('puts the position before the arrows, so the arrows do not move while stepping', async () => {
    const { container } = await loaded()
    const nav = [...container.querySelector('.diagit-diff-nav')!.children]

    expect(nav.map(accessibleName)).toEqual([
      '3 changes',
      'Previous change',
      'Next change',
      '·',
      'Show all',
    ])
  })

  it('puts the fold under the diagram, not into the toolbar', async () => {
    const { container } = await loaded()

    expect(container.querySelector('.diagit-toolbar .diagit-code-fold')).toBeNull()
    expect(foldRow(container).nextElementSibling).toBe(changeCode(container))
  })

  it('points to the review comments the code of the change hides and leads back to them', async () => {
    const { container, codeFold } = await loaded()
    codeFold.countReviewComments(2)
    const comments = container.querySelector<HTMLButtonElement>('.diagit-code-fold-comments')!
    expect(comments.hidden).toBe(true)

    next(container)

    expect(comments.textContent).toBe('2 review comments')
    expect(comments.hidden).toBe(false)

    comments.click()

    expect(rowText(container)).toBe('All changes | Whole file')
    expect(hostCodeHidden).toBe(false)
    expect(comments.hidden).toBe(true)
  })
})
