import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { browser } from 'wxt/browser'
import { BlobPage } from '../../src/git-hosts/BlobPage'
import {
  CODE_HIDDEN_ATTRIBUTE,
  HOST_TAG,
  PLACEMENT_NOTICE_TAG,
} from '../../src/platform/injectedElements'
import { BlobViewerController } from '../../src/views/blob-viewer/BlobViewerController'
import { HostPage } from '../../src/platform/page/HostPage'
import { FakeContentScriptContext } from '../fakes/FakeContentScriptContext'
import { FakeHttpClient } from '../fakes/FakeHttpClient'
import { FakeNotation } from '../fakes/FakeNotation'
import { FakeNotationLookup } from '../fakes/FakeNotationLookup'
import { FAKE_REPORT_CONTEXT } from '../fakes/fakeReportContext'
import { codeStartSettingIn, codeVisibilityIn } from '../fakes/codeVisibilityIn'
import { MemoryStorageArea } from '../fakes/MemoryStorageArea'

vi.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      sendMessage: vi.fn<typeof browser.runtime.sendMessage>(() => Promise.resolve(true)),
    },
    extension: { inIncognitoContext: false },
  },
}))

const context = new FakeContentScriptContext()

function pageAt(pathname: string): HostPage {
  const win = {
    location: { pathname, origin: 'https://github.com', search: '', hostname: 'github.com' },
    document,
  } as unknown as Window
  return new HostPage(context.ctx, win)
}

const blobPage = new BlobPage(
  {
    blobSegment: '/blob/',
    rawSegment: '/raw/',
    contentSelectors: ['.code'],
    insertClimb: 'section',
  },
  new FakeHttpClient().respondWith({ 'https://github.com/o/r/raw/main/order.bpmn': '<bpmn/>' }),
)

afterEach(() => {
  context.invalidate()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('BlobViewerController', () => {
  it('renders the diagram above the file of a diagram blob page', async () => {
    document.body.innerHTML = '<section id="file"><div class="code"></div></section>'

    new BlobViewerController(
      pageAt('/o/r/blob/main/order.bpmn'),
      blobPage,
      FAKE_REPORT_CONTEXT,
      new FakeNotationLookup(),
      undefined,
      codeVisibilityIn(),
    ).start()

    const file = document.getElementById('file')!
    await vi.waitFor(() => expect(file.previousElementSibling?.localName).toBe(HOST_TAG))
    const toolbar = file.previousElementSibling!.shadowRoot!.querySelector('.diagit-toolbar')!
    expect(toolbar.querySelector('.file-name')!.textContent).toBe('order.bpmn')
  })

  it('moves the clearance under the host sticky header from the file to the panel', async () => {
    document.body.innerHTML = `
      <style>.below-sticky-header { margin-top: 44px; }</style>
      <section id="file" class="below-sticky-header"><div class="code"></div></section>`
    new BlobViewerController(
      pageAt('/o/r/blob/main/order.bpmn'),
      blobPage,
      FAKE_REPORT_CONTEXT,
      new FakeNotationLookup(),
      undefined,
      codeVisibilityIn(),
    ).start()

    const file = document.getElementById('file')!
    await vi.waitFor(() => expect(file.previousElementSibling?.localName).toBe(HOST_TAG))
    const panelContainer = file.previousElementSibling!.shadowRoot!.querySelector('div')!
    expect(panelContainer.style.paddingTop).toBe('44px')
    expect(getComputedStyle(file).marginTop).toBe('0px')

    context.invalidate()

    expect(document.querySelector(HOST_TAG)).toBeNull()
    expect(getComputedStyle(file).marginTop).toBe('44px')
  })

  it('waits for the panel of another viewer to leave before it mounts its own', async () => {
    document.body.innerHTML = '<section id="file"><div class="code"></div></section>'
    const file = document.getElementById('file')!
    const otherViewersPanel = document.createElement(HOST_TAG)
    file.before(otherViewersPanel)

    new BlobViewerController(
      pageAt('/o/r/blob/main/order.bpmn'),
      blobPage,
      FAKE_REPORT_CONTEXT,
      new FakeNotationLookup(),
      undefined,
      codeVisibilityIn(),
    ).start()
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(document.querySelectorAll(HOST_TAG)).toHaveLength(1)
    expect(otherViewersPanel.isConnected).toBe(true)
    expect(otherViewersPanel.shadowRoot).toBeNull()

    otherViewersPanel.remove()

    await vi.waitFor(() => expect(file.previousElementSibling?.localName).toBe(HOST_TAG), {
      timeout: 2000,
    })
  })

  it('removes its panel when navigating to a file of a notation it cannot render', async () => {
    document.body.innerHTML = '<section id="file"><div class="code"></div></section>'
    const file = document.getElementById('file')!
    const pathname = { value: '/o/r/blob/main/order.bpmn' }
    const win = {
      location: {
        get pathname() {
          return pathname.value
        },
        origin: 'https://github.com',
        search: '',
        hostname: 'github.com',
        hash: '',
      },
      document,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    } as unknown as Window
    new BlobViewerController(
      new HostPage(context.ctx, win),
      blobPage,
      FAKE_REPORT_CONTEXT,
      new FakeNotationLookup([new FakeNotation()]),
      undefined,
      codeVisibilityIn(),
    ).start()
    await vi.waitFor(() => expect(file.previousElementSibling?.localName).toBe(HOST_TAG))

    pathname.value = '/o/r/blob/main/rules.dmn'
    document.body.append(document.createElement('div'))

    await vi.waitFor(() => expect(document.querySelector(HOST_TAG)).toBeNull())
  })

  it('themes the panel with the Miragon tokens', async () => {
    document.body.innerHTML = '<section id="file"><div class="code"></div></section>'

    new BlobViewerController(
      pageAt('/o/r/blob/main/order.bpmn'),
      blobPage,
      FAKE_REPORT_CONTEXT,
      new FakeNotationLookup(),
      undefined,
      codeVisibilityIn(),
    ).start()

    const file = document.getElementById('file')!
    await vi.waitFor(() => expect(file.previousElementSibling?.localName).toBe(HOST_TAG))
    const panelStyles = file.previousElementSibling!.shadowRoot!.querySelectorAll('style')
    const panelCss = [...panelStyles].map((style) => style.textContent).join('\n')
    expect(panelCss).toContain('--cd-ui-text')
    expect(panelCss).toContain('--diagit-font:')
    expect(panelCss).toContain('--diagit-font-mono:')
    expect(panelCss).not.toContain(':root')
  })

  it('renders nothing on a blob page without a diagram', async () => {
    document.body.innerHTML = '<section><div class="code"></div></section>'

    new BlobViewerController(
      pageAt('/o/r/blob/main/README.md'),
      blobPage,
      FAKE_REPORT_CONTEXT,
      new FakeNotationLookup(),
      undefined,
      codeVisibilityIn(),
    ).start()
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(document.querySelector(HOST_TAG)).toBeNull()
  })

  describe('the code fold', () => {
    function start(controllerBlobPage = blobPage): void {
      new BlobViewerController(
        pageAt('/o/r/blob/main/order.bpmn'),
        controllerBlobPage,
        FAKE_REPORT_CONTEXT,
        new FakeNotationLookup(),
        undefined,
        codeVisibilityIn(),
      ).start()
    }

    async function mountedCodeButton(): Promise<HTMLButtonElement> {
      const button = await vi.waitFor(() => {
        const found = document
          .querySelector(HOST_TAG)
          ?.shadowRoot?.querySelector<HTMLButtonElement>('.diagit-code-fold-toggle')
        expect(found).toBeTruthy()
        return found!
      })
      return button
    }

    it('starts with the code shown and hides it on a click', async () => {
      document.body.innerHTML = '<section id="file"><div class="code"></div></section>'
      start()

      const button = await mountedCodeButton()
      const panel = document.querySelector(HOST_TAG)!
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(panel.hasAttribute(CODE_HIDDEN_ATTRIBUTE)).toBe(false)

      button.click()

      expect(panel.hasAttribute(CODE_HIDDEN_ATTRIBUTE)).toBe(true)
      expect(getComputedStyle(document.querySelector('.code')!).display).toBe('none')
    })

    it('puts the fold under the diagram, not into the toolbar', async () => {
      document.body.innerHTML = '<section id="file"><div class="code"></div></section>'
      start()

      const button = await mountedCodeButton()

      expect(button.closest('.diagit-toolbar')).toBeNull()
      expect(button.closest('.diagit-file-panel')!.lastElementChild).toBe(button.parentElement)
    })

    it('keeps the choice when the host renders the file again', async () => {
      document.body.innerHTML = '<section id="file"><div class="code"></div></section>'
      start()
      ;(await mountedCodeButton()).click()

      document.body.innerHTML = '<section id="file"><div class="code"></div></section>'

      const button = await mountedCodeButton()
      expect(button.getAttribute('aria-expanded')).toBe('false')
      expect(document.querySelector(HOST_TAG)!.hasAttribute(CODE_HIDDEN_ATTRIBUTE)).toBe(true)
    })

    it('brings the code back when the diagram cannot be shown', async () => {
      const failingBlobPage = new BlobPage(
        {
          blobSegment: '/blob/',
          rawSegment: '/raw/',
          contentSelectors: ['.code'],
          insertClimb: 'section',
        },
        new FakeHttpClient().failEverythingWith(new Error('offline')),
      )
      document.body.innerHTML = '<section id="file"><div class="code"></div></section>'
      start(failingBlobPage)
      const button = await mountedCodeButton()
      button.click()

      const panel = document.querySelector(HOST_TAG)!
      await vi.waitFor(() => expect(panel.shadowRoot!.querySelector('.diagit-notice')).toBeTruthy())
      expect(panel.hasAttribute(CODE_HIDDEN_ATTRIBUTE)).toBe(false)
      expect(button.disabled).toBe(true)
    })

    it('starts with the code shown on a link to a line, even when the options say alone', async () => {
      const area = new MemoryStorageArea()
      await codeStartSettingIn(area).write('hidden')
      document.body.innerHTML = '<section id="file"><div class="code"></div></section>'
      const page = pageAt('/o/r/blob/main/order.bpmn')
      Object.assign(page.location, { hash: '#L42' })
      new BlobViewerController(
        page,
        blobPage,
        FAKE_REPORT_CONTEXT,
        new FakeNotationLookup(),
        undefined,
        codeVisibilityIn(area),
      ).start()

      const button = await mountedCodeButton()
      expect(button.getAttribute('aria-expanded')).toBe('true')
      expect(document.querySelector(HOST_TAG)!.hasAttribute(CODE_HIDDEN_ATTRIBUTE)).toBe(false)
    })

    it('shows the code again once the panel is gone', async () => {
      document.body.innerHTML = '<section id="file"><div class="code"></div></section>'
      start()
      ;(await mountedCodeButton()).click()

      context.invalidate()

      expect(getComputedStyle(document.querySelector('.code')!).display).not.toBe('none')
    })
  })

  describe('when the page offers no place for the view', () => {
    const ALL_MOUNT_RETRIES_MS = 7_000

    function startOn(pathname: string): void {
      new BlobViewerController(
        pageAt(pathname),
        blobPage,
        FAKE_REPORT_CONTEXT,
        new FakeNotationLookup(),
        undefined,
        codeVisibilityIn(),
      ).start()
    }

    function noticeText(): string {
      return document.querySelector(PLACEMENT_NOTICE_TAG)?.shadowRoot?.textContent ?? ''
    }

    function noticeButtons(): HTMLButtonElement[] {
      return [
        ...document.querySelector(PLACEMENT_NOTICE_TAG)!.shadowRoot!.querySelectorAll('button'),
      ]
    }

    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('shows a notice once every attempt to place the view has failed', async () => {
      document.body.innerHTML = '<main><p>The host moved the code somewhere new.</p></main>'
      startOn('/o/r/blob/main/order.bpmn')

      await vi.advanceTimersByTimeAsync(ALL_MOUNT_RETRIES_MS)

      expect(noticeText()).toContain('view could not be added')
      expect(noticeText()).toContain('Report problem')
      expect(
        document
          .querySelector(PLACEMENT_NOTICE_TAG)!
          .shadowRoot!.querySelector<HTMLElement>('.diagit-toast')!.dataset.tone,
      ).toBe('warning')
      const openTab = vi.spyOn(window, 'open').mockReturnValue(null)
      const reportButton = noticeButtons().find(
        (button) => button.textContent === 'Report problem',
      )!
      reportButton.click()
      const fields = new URL(String(openTab.mock.calls[0]![0])).searchParams
      expect(fields.get('where')).toBe(FAKE_REPORT_CONTEXT.where)
      expect(fields.get('env')).toBe(FAKE_REPORT_CONTEXT.environment)
    })

    it('offers to open the model in the viewer as the primary action', async () => {
      document.body.innerHTML = '<main></main>'
      startOn('/o/r/blob/main/order.bpmn')
      await vi.advanceTimersByTimeAsync(ALL_MOUNT_RETRIES_MS)

      const [openButton] = noticeButtons()
      expect(openButton!.textContent).toBe('Open in Diagit')
      expect(openButton!.classList).toContain('btn-primary')
      openButton!.click()

      expect(browser.runtime.sendMessage).toHaveBeenCalledWith({
        type: 'openViewer',
        url: 'https://github.com/o/r/raw/main/order.bpmn',
      })
      expect(document.querySelector(PLACEMENT_NOTICE_TAG)).toBeNull()
    })

    it('offers no viewer in an incognito window, where it would open in a normal one', async () => {
      vi.mocked(browser.extension).inIncognitoContext = true
      document.body.innerHTML = '<main></main>'
      startOn('/o/r/blob/main/order.bpmn')
      await vi.advanceTimersByTimeAsync(ALL_MOUNT_RETRIES_MS)
      vi.mocked(browser.extension).inIncognitoContext = false

      expect(noticeButtons().map((button) => button.textContent)).not.toContain('Open in Diagit')
      expect(noticeText()).toContain('Report problem')
      expect(noticeText()).not.toContain('Open the file in Diagit')
    })

    it('stays quiet on a file that is not a diagram', async () => {
      document.body.innerHTML = '<main></main>'
      startOn('/o/r/blob/main/README.md')

      await vi.advanceTimersByTimeAsync(ALL_MOUNT_RETRIES_MS)

      expect(document.querySelector(PLACEMENT_NOTICE_TAG)).toBeNull()
    })

    it('keeps the notice away once it was dismissed', async () => {
      document.body.innerHTML = '<main></main>'
      startOn('/o/r/blob/main/order.bpmn')
      await vi.advanceTimersByTimeAsync(ALL_MOUNT_RETRIES_MS)

      const dismiss = document
        .querySelector(PLACEMENT_NOTICE_TAG)!
        .shadowRoot!.querySelector<HTMLButtonElement>('[aria-label="Close"]')!
      dismiss.click()
      document.querySelector('main')!.append(document.createElement('p'))
      await vi.advanceTimersByTimeAsync(ALL_MOUNT_RETRIES_MS)

      expect(document.querySelector(PLACEMENT_NOTICE_TAG)).toBeNull()
    })

    it('removes the notice once the view finds its place', async () => {
      document.body.innerHTML = '<main></main>'
      startOn('/o/r/blob/main/order.bpmn')
      await vi.advanceTimersByTimeAsync(ALL_MOUNT_RETRIES_MS)

      document.querySelector('main')!.innerHTML = '<section><div class="code"></div></section>'
      await vi.advanceTimersByTimeAsync(ALL_MOUNT_RETRIES_MS)

      expect(document.querySelector(HOST_TAG)).not.toBeNull()
      expect(document.querySelector(PLACEMENT_NOTICE_TAG)).toBeNull()
    })
  })
})
