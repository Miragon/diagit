import { browser, $, $$, expect } from '@wdio/globals'

/**
 * The GitHub single-commit content script: on a `/commit/<sha>` diff view it
 * should read the commit metadata (parent/commit SHAs + file list) from
 * `/api/v3`, fetch the changed `.bpmn` file's XML, and mount the diff panel with
 * a rendered diagram above the file's code box. Runs identically on Chrome, Edge
 * and Firefox.
 */
describe('GitHub commit diff (content script)', () => {
  const sha = 'c0ffee00c0ffee00c0ffee00c0ffee00c0ffee00'

  it('mounts a diff panel with a rendered diagram for a changed .bpmn file', async () => {
    await browser.url(`/octo/flows/commit/${sha}`)

    const host = $('diagit-diff')
    await host.waitForExist({ timeout: 20_000 })
    await host.scrollIntoView()

    // A modified file opens on "Diff", which renders both models on diagram-js canvases.
    const shape = host.shadow$('.djs-element')
    await expect(shape).toBeExisting()

    // Additive: the host's own diff table stays in the page.
    await expect($('table[data-diff-anchor]')).toBeExisting()
  })

  it('does not stack a second panel when the file is re-rendered (Viewed toggle)', async () => {
    await browser.url(`/octo/flows/commit/${sha}`)

    const host = $('diagit-diff')
    await host.waitForExist({ timeout: 20_000 })

    await browser.execute(() => {
      const code = document.querySelector('[role="region"] .border')
      code?.replaceWith(code.cloneNode(true))
    })

    await browser.pause(1_000)
    const panels = await $$('diagit-diff')
    await expect(panels).toBeElementsArrayOfSize(1)
  })
})

describe('GitHub commit diff: the Code button', () => {
  it('hides the diff table under the panel', async () => {
    await browser.url('/octo/flows/commit/c0ffee00c0ffee00c0ffee00c0ffee00c0ffee00')
    const host = $('diagit-diff')
    await host.waitForExist({ timeout: 20_000 })
    await host.scrollIntoView()
    await host.shadow$('.djs-element').waitForExist({ timeout: 20_000 })

    await host.shadow$('.diagit-code-fold-toggle').click()

    await expect($('table[data-diff-anchor]')).not.toBeDisplayed()
    await expect($('h3[id^="heading-"]')).toBeDisplayed()
    await expect(host).toBeDisplayed()
  })
})
