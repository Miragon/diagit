import { afterEach, describe, expect, it, vi } from 'vitest'
import { HostPage, type PanelHandle } from '../../src/platform/page/HostPage'
import { FakeContentScriptContext } from '../fakes/FakeContentScriptContext'

const context = new FakeContentScriptContext()
const page = new HostPage(context.ctx)

afterEach(() => {
  context.invalidate()
  document.body.innerHTML = ''
})

describe('HostPage.onChange', () => {
  it('collapses a burst of DOM changes and navigation into one call', async () => {
    const onChange = vi.fn<() => void>()
    page.onChange(50, onChange)

    document.body.append(document.createElement('div'))
    document.body.append(document.createElement('div'))
    context.navigate()
    await new Promise((resolve) => setTimeout(resolve, 60))

    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('keeps reacting after the host replaces the body element', async () => {
    const onChange = vi.fn<() => void>()
    page.onChange(10, onChange)

    document.body.replaceWith(document.createElement('body'))
    await new Promise((resolve) => setTimeout(resolve, 30))
    onChange.mockClear()
    document.body.append(document.createElement('div'))
    await new Promise((resolve) => setTimeout(resolve, 30))

    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('stops reacting once the content script is invalidated', async () => {
    const onChange = vi.fn<() => void>()
    page.onChange(10, onChange)

    context.invalidate()
    document.body.append(document.createElement('div'))
    await new Promise((resolve) => setTimeout(resolve, 30))

    expect(onChange).not.toHaveBeenCalled()
  })

  it('drops a change that is still waiting when the content script is invalidated', async () => {
    const onChange = vi.fn<() => void>()
    page.onChange(10, onChange)

    document.body.append(document.createElement('div'))
    await Promise.resolve()
    context.invalidate()
    await new Promise((resolve) => setTimeout(resolve, 30))

    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('HostPage after the extension was updated or removed', () => {
  it('stops reacting and removes its panels once its extension context is gone', async () => {
    const onChange = vi.fn<() => void>()
    page.onChange(10, onChange)
    const destroy = vi.fn<PanelHandle['destroy']>()
    await page.mountPanel({
      name: 'diagit-test-panel',
      anchor: document.body.appendChild(document.createElement('div')),
      append: 'first',
      css: '',
      render: () => ({ destroy }),
    })

    context.loseExtensionContext()
    document.body.append(document.createElement('div'))
    context.navigate()
    await new Promise((resolve) => setTimeout(resolve, 30))

    expect(onChange).not.toHaveBeenCalled()
    expect(destroy).toHaveBeenCalled()
  })
})

describe('HostPage navigation after the extension was updated or removed', () => {
  it('ignores a navigation once its extension context is gone', async () => {
    const onChange = vi.fn<() => void>()
    page.onChange(10, onChange)

    context.loseExtensionContext()
    context.navigate()
    await new Promise((resolve) => setTimeout(resolve, 30))

    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('HostPage.onElementChange', () => {
  it('stops reacting and drops a waiting change once stopped', async () => {
    const onChange = vi.fn<() => void>()
    const target = document.body.appendChild(document.createElement('div'))
    const stop = page.onElementChange(target, { childList: true }, 10, onChange)

    target.append(document.createElement('span'))
    await Promise.resolve()
    stop()
    target.append(document.createElement('span'))
    await new Promise((resolve) => setTimeout(resolve, 30))

    expect(onChange).not.toHaveBeenCalled()
  })

  it('leaves no invalidation listener behind once stopped', () => {
    const before = context.pendingInvalidationListeners
    const stop = page.onElementChange(document.body, { childList: true }, 10, vi.fn())

    stop()

    expect(context.pendingInvalidationListeners).toBe(before)
  })
})

describe('HostPage.mountPanel', () => {
  it('leaves no invalidation listener behind once the panel is removed', async () => {
    const anchor = document.body.appendChild(document.createElement('div'))
    const destroy = vi.fn<PanelHandle['destroy']>()
    const before = context.pendingInvalidationListeners

    const panel = await page.mountPanel({
      name: 'diagit-test-panel',
      anchor,
      append: 'first',
      css: '',
      render: () => ({ destroy }),
    })
    panel.remove()

    expect(destroy).toHaveBeenCalled()
    expect(context.pendingInvalidationListeners).toBe(before)
  })

  it('still removes the panel when the content script is invalidated', async () => {
    const anchor = document.body.appendChild(document.createElement('div'))
    const destroy = vi.fn<PanelHandle['destroy']>()
    await page.mountPanel({
      name: 'diagit-test-panel',
      anchor,
      append: 'first',
      css: '',
      render: () => ({ destroy }),
    })

    context.invalidate()

    expect(destroy).toHaveBeenCalled()
    expect(anchor.querySelector('diagit-test-panel')).toBeNull()
  })
})

describe('HostPage.mountPanel inside a right-to-left host element', () => {
  it('keeps the panel left-to-right', async () => {
    const fileName = document.body.appendChild(document.createElement('h3'))
    fileName.style.direction = 'rtl'
    const anchor = fileName.appendChild(document.createElement('code'))

    const panel = await page.mountPanel({
      name: 'diagit-test-panel',
      anchor,
      append: 'after',
      css: '',
      render: () => ({ destroy: vi.fn<PanelHandle['destroy']>() }),
    })

    expect(getComputedStyle(panel.shadowHost).direction).toBe('ltr')
  })
})
