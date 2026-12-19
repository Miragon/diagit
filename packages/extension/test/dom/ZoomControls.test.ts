import { afterEach, describe, expect, it, vi } from 'vitest'
import { ZoomControls, type Zoomable } from '../../src/platform/ui/ZoomControls'
import { FakeFullScreen } from '../fakes/FakeFullScreen'

function controlsFor() {
  const target = {
    zoomBy: vi.fn<Zoomable['zoomBy']>(),
    resetZoom: vi.fn<Zoomable['resetZoom']>(),
    fit: vi.fn<Zoomable['fit']>(),
  }
  const controls = new ZoomControls(target)
  const button = (label: string) =>
    controls.element.querySelector<HTMLButtonElement>(`[aria-label^="${label}"]`)!
  return { target, controls, button }
}

describe('ZoomControls', () => {
  it('shows the zoom level as a percentage on the reset button', () => {
    const { controls, button } = controlsFor()

    controls.showLevel(0.856)

    expect(button('Reset zoom').textContent).toBe('86%')
    expect(button('Reset zoom').getAttribute('aria-label')).toBe('Reset zoom, 86%')
  })

  it('hides itself while there is no zoomable canvas', () => {
    const { controls } = controlsFor()

    expect(controls.element.hidden).toBe(true)
    controls.showLevel(1)
    expect(controls.element.hidden).toBe(false)
    controls.showLevel(null)
    expect(controls.element.hidden).toBe(true)
  })

  it('keeps its final shape with disabled controls while the diagram loads', () => {
    const { controls, button } = controlsFor()

    controls.showLoading()

    expect(controls.element.hidden).toBe(false)
    expect(button('Zoom in').hidden).toBe(false)
    expect(button('Zoom in').disabled).toBe(true)
    expect(button('Reset zoom').disabled).toBe(true)
    expect(button('Reset zoom').querySelector('.diagit-skeleton')).not.toBeNull()
  })

  it('enables the controls once the diagram is rendered', () => {
    const { controls, button } = controlsFor()
    controls.showLoading()

    controls.showLevel(1)

    expect(button('Zoom in').disabled).toBe(false)
    expect(button('Reset zoom').textContent).toBe('100%')
  })

  it('resets, fits and zooms the target', () => {
    const { target, controls, button } = controlsFor()
    controls.showLevel(1)

    button('Reset zoom').click()
    button('Fit to view').click()
    button('Zoom in').click()
    button('Zoom out').click()

    expect(target.resetZoom).toHaveBeenCalledOnce()
    expect(target.fit).toHaveBeenCalledOnce()
    expect(target.zoomBy).toHaveBeenNthCalledWith(1, 1.2)
    expect(target.zoomBy).toHaveBeenNthCalledWith(2, 1 / 1.2)
  })

  it('names the group and every control', () => {
    const { controls } = controlsFor()

    expect(controls.element.getAttribute('role')).toBe('group')
    expect(controls.element.getAttribute('aria-label')).toBe('Zoom')
    const labels = [...controls.element.querySelectorAll('button')].map((button) =>
      button.getAttribute('aria-label'),
    )
    expect(labels).toEqual(['Zoom out', 'Reset zoom', 'Zoom in', 'Fit to view'])
    expect(controls.element.querySelector('.diagit-zoom-fit')!.textContent).toBe('Fit')
  })

  describe('expanding', () => {
    afterEach(() => {
      FakeFullScreen.uninstall()
      document.body.replaceChildren()
    })

    function expandingControls() {
      FakeFullScreen.install()
      const panel = document.createElement('div')
      document.body.append(panel)
      const parts = controlsFor()
      parts.controls.allowExpanding(panel)
      panel.append(parts.controls.element)
      parts.controls.showLevel(1)
      const visibleLabels = () =>
        [...parts.controls.element.querySelectorAll('button')]
          .filter((button) => !button.hidden)
          .map((button) => button.title || button.getAttribute('aria-label'))
      return { ...parts, panel, visibleLabels }
    }

    it('offers Expand in place of Full screen while the panel is in the page', () => {
      const { button, visibleLabels } = expandingControls()

      expect(visibleLabels()).toEqual([
        'Zoom out',
        'Reset zoom',
        'Zoom in',
        'Fit to view',
        'Expand',
      ])
      expect(button('Expand').getAttribute('aria-pressed')).toBe('false')
    })

    it('offers Full screen and Collapse in the dialog', () => {
      const { panel, button, visibleLabels } = expandingControls()

      button('Expand').click()

      expect(panel.parentElement!.tagName).toBe('DIALOG')
      expect(visibleLabels()).toEqual([
        'Zoom out',
        'Reset zoom',
        'Zoom in',
        'Fit to view',
        'Full screen',
        'Collapse',
      ])
      expect(button('Expand').getAttribute('aria-pressed')).toBe('true')
      expect(document.activeElement).toBe(button('Expand'))
    })

    it('puts the panel back and focuses the button on Collapse', () => {
      const { panel, button } = expandingControls()
      button('Expand').click()

      button('Expand').click()

      expect(panel.parentElement).toBe(document.body)
      expect(document.activeElement).toBe(button('Expand'))
      expect(button('Full screen').hidden).toBe(true)
    })

    it('goes to full screen from the dialog and back to the dialog', async () => {
      const { panel, button, visibleLabels } = expandingControls()
      button('Expand').click()

      button('Full screen').click()
      await FakeFullScreen.settled()

      expect(document.fullscreenElement).toBe(panel)
      expect(visibleLabels()).toEqual([
        'Zoom out',
        'Reset zoom',
        'Zoom in',
        'Fit to view',
        'Exit full screen',
      ])

      await FakeFullScreen.exit()

      expect(panel.parentElement!.tagName).toBe('DIALOG')
      expect(button('Expand').hidden).toBe(false)
    })

    it('keeps the way out of the dialog while there is nothing to show', () => {
      const { controls, button } = expandingControls()
      button('Expand').click()

      controls.hide()

      expect(controls.element.hidden).toBe(false)
      expect(button('Expand').hidden).toBe(false)

      button('Expand').click()

      expect(controls.element.hidden).toBe(true)
    })

    it('collapses on request, before the panel goes away', () => {
      const { controls, panel, button } = expandingControls()
      button('Expand').click()

      controls.collapse()

      expect(panel.parentElement).toBe(document.body)
      expect(document.querySelector('dialog')).toBeNull()
    })

    it('still expands where the browser does not allow full screen', () => {
      const { controls, button } = controlsFor()
      const panel = document.createElement('div')
      document.body.append(panel)
      controls.allowExpanding(panel)
      panel.append(controls.element)

      button('Expand').click()

      expect(panel.parentElement!.tagName).toBe('DIALOG')
      expect(controls.element.querySelector('.diagit-zoom-full-screen')).toBeNull()
    })
  })

  describe('full screen', () => {
    afterEach(() => {
      vi.restoreAllMocks()
      FakeFullScreen.uninstall()
      document.body.replaceChildren()
    })

    function fullScreenControls() {
      FakeFullScreen.install()
      const panel = document.createElement('div')
      document.body.append(panel)
      const parts = controlsFor()
      parts.controls.allowFullScreen(panel)
      panel.append(parts.controls.element)
      return { ...parts, panel, fullScreenButton: () => parts.button('Full screen') }
    }

    it('offers no full screen button where the browser does not allow full screen', () => {
      const { controls } = controlsFor()

      controls.allowFullScreen(document.createElement('div'))

      expect(controls.element.querySelector('.diagit-zoom-full-screen')).toBeNull()
    })

    it('adds an unpressed full screen button after Fit', () => {
      const { controls, fullScreenButton } = fullScreenControls()

      const labels = [...controls.element.querySelectorAll('button')].map((button) =>
        button.getAttribute('aria-label'),
      )
      expect(labels).toEqual(['Zoom out', 'Reset zoom', 'Zoom in', 'Fit to view', 'Full screen'])
      expect(fullScreenButton().getAttribute('aria-pressed')).toBe('false')
      expect(fullScreenButton().title).toBe('Full screen')
    })

    it('puts the panel in full screen and presses the button', async () => {
      const { panel, fullScreenButton } = fullScreenControls()

      fullScreenButton().click()
      await FakeFullScreen.settled()

      expect(document.fullscreenElement).toBe(panel)
      expect(fullScreenButton().getAttribute('aria-pressed')).toBe('true')
      expect(fullScreenButton().title).toBe('Exit full screen')
      expect(fullScreenButton().getAttribute('aria-label')).toBe('Full screen')
    })

    it('recognises full screen of a panel inside a shadow root', async () => {
      FakeFullScreen.install()
      const host = document.createElement('div')
      document.body.append(host)
      const panel = document.createElement('div')
      const shadowRoot = host.attachShadow({ mode: 'open' })
      shadowRoot.append(panel)
      const { controls, button } = controlsFor()
      controls.allowFullScreen(panel)
      panel.append(controls.element)

      button('Full screen').click()
      await FakeFullScreen.settled()

      expect(shadowRoot.fullscreenElement).toBe(panel)
      expect(document.fullscreenElement).toBe(host)
      expect(button('Full screen').getAttribute('aria-pressed')).toBe('true')

      await FakeFullScreen.exit()

      expect(button('Full screen').getAttribute('aria-pressed')).toBe('false')
    })

    it('leaves full screen through the button', async () => {
      const { fullScreenButton } = fullScreenControls()
      fullScreenButton().click()
      await FakeFullScreen.settled()

      fullScreenButton().click()
      await FakeFullScreen.settled()

      expect(document.fullscreenElement).toBeNull()
      expect(fullScreenButton().getAttribute('aria-pressed')).toBe('false')
      expect(fullScreenButton().title).toBe('Full screen')
    })

    it('follows the browser when Esc leaves full screen', async () => {
      const { fullScreenButton } = fullScreenControls()
      fullScreenButton().click()
      await FakeFullScreen.settled()

      await FakeFullScreen.exit()

      expect(fullScreenButton().getAttribute('aria-pressed')).toBe('false')
    })

    it('brings the page back to where it was scrolled when full screen ends', async () => {
      const { fullScreenButton } = fullScreenControls()
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
      vi.spyOn(window, 'scrollY', 'get').mockReturnValue(840)
      fullScreenButton().click()
      await FakeFullScreen.settled()
      expect(scrollTo).not.toHaveBeenCalled()

      await FakeFullScreen.exit()

      expect(scrollTo).toHaveBeenCalledWith({ top: 840, behavior: 'instant' })
    })

    it('keeps only the full screen button while there is no zoomable canvas', () => {
      const { controls, fullScreenButton } = fullScreenControls()

      controls.showLevel(null)

      expect(controls.element.hidden).toBe(false)
      expect(fullScreenButton().hidden).toBe(false)
      expect(controls.element.querySelector<HTMLElement>('.diagit-zoom-fit')!.hidden).toBe(true)
      expect(controls.element.querySelector<HTMLElement>('.diagit-zoom-divider')!.hidden).toBe(true)
      controls.showLevel(1)
      expect(controls.element.querySelector<HTMLElement>('.diagit-zoom-fit')!.hidden).toBe(false)
    })

    it('hides the whole island on request', () => {
      const { controls } = fullScreenControls()
      controls.showLevel(1)

      controls.hide()

      expect(controls.element.hidden).toBe(true)
    })

    it('keeps the way out of full screen while there is nothing to show', async () => {
      const { controls, fullScreenButton } = fullScreenControls()
      fullScreenButton().click()
      await FakeFullScreen.settled()

      controls.hide()

      expect(controls.element.hidden).toBe(false)
      expect(fullScreenButton().hidden).toBe(false)
      expect(controls.element.querySelector<HTMLElement>('.diagit-zoom-fit')!.hidden).toBe(true)

      await FakeFullScreen.exit()

      expect(controls.element.hidden).toBe(true)
    })

    it('stays unpressed when the browser refuses full screen', async () => {
      const { fullScreenButton } = fullScreenControls()
      FakeFullScreen.refuse()

      fullScreenButton().click()
      await Promise.resolve()
      await Promise.resolve()

      expect(fullScreenButton().getAttribute('aria-pressed')).toBe('false')
    })
  })
})

describe('ZoomControls larger view', () => {
  afterEach(() => {
    FakeFullScreen.uninstall()
    document.body.replaceChildren()
  })

  function panelControls() {
    const panel = document.createElement('div')
    document.body.append(panel)
    const views: string[] = []
    const controls = new ZoomControls(
      {
        zoomBy: vi.fn<Zoomable['zoomBy']>(),
        resetZoom: vi.fn<Zoomable['resetZoom']>(),
        fit: vi.fn<Zoomable['fit']>(),
      },
      (view) => views.push(view),
    )
    panel.append(controls.element)
    const button = (label: string) =>
      controls.element.querySelector<HTMLButtonElement>(`[aria-label^="${label}"]`)!
    return { controls, button, panel, views }
  }

  it('names the dialog as the larger view of a panel in a host page', () => {
    FakeFullScreen.install()
    const { controls, panel } = panelControls()

    controls.allowExpanding(panel)

    expect(controls.largerView).toBe('expanded')
  })

  it('names full screen as the larger view of a panel on its own page', () => {
    FakeFullScreen.install()
    const { controls, panel } = panelControls()

    controls.allowFullScreen(panel)

    expect(controls.largerView).toBe('fullScreen')
  })

  it('has no larger view where the browser does not allow full screen', () => {
    const { controls, panel } = panelControls()

    controls.allowFullScreen(panel)

    expect(controls.largerView).toBeNull()
  })

  it('enlarges a panel in a host page into the dialog', async () => {
    FakeFullScreen.install()
    const { controls, panel, views } = panelControls()
    controls.allowExpanding(panel)

    const enlarged = await controls.enlarge()

    expect(enlarged).toBe(true)
    expect(panel.parentElement!.tagName).toBe('DIALOG')
    expect(views).toEqual(['expanded'])
  })

  it('enlarges a panel on its own page into full screen', async () => {
    FakeFullScreen.install()
    const { controls, panel, views } = panelControls()
    controls.allowFullScreen(panel)

    const enlarged = await controls.enlarge()
    await FakeFullScreen.settled()

    expect(enlarged).toBe(true)
    expect(document.fullscreenElement).toBe(panel)
    expect(views).toEqual(['fullScreen'])
  })

  it('stays inline when the browser refuses full screen', async () => {
    FakeFullScreen.install()
    FakeFullScreen.refuse()
    const { controls, panel, views } = panelControls()
    controls.allowFullScreen(panel)

    const enlarged = await controls.enlarge()

    expect(enlarged).toBe(false)
    expect(document.fullscreenElement).toBeNull()
    expect(views).toEqual([])
  })

  it('reports every step from the page to full screen and back', async () => {
    FakeFullScreen.install()
    const { controls, panel, button, views } = panelControls()
    controls.allowExpanding(panel)

    button('Expand').click()
    button('Full screen').click()
    await FakeFullScreen.settled()
    await FakeFullScreen.exit()
    button('Expand').click()

    expect(views).toEqual(['expanded', 'fullScreen', 'expanded', 'inline'])
  })

  it('leaves the focus where the listener put it on expanding', () => {
    FakeFullScreen.install()
    const outside = document.createElement('button')
    document.body.append(outside)
    const panel = document.createElement('div')
    document.body.append(panel)
    const controls = new ZoomControls(
      {
        zoomBy: vi.fn<Zoomable['zoomBy']>(),
        resetZoom: vi.fn<Zoomable['resetZoom']>(),
        fit: vi.fn<Zoomable['fit']>(),
      },
      () => outside.focus(),
    )
    panel.append(controls.element)
    controls.allowExpanding(panel)

    controls.element.querySelector<HTMLButtonElement>('[aria-label="Expand"]')!.click()

    expect(document.activeElement).toBe(outside)
  })
})
