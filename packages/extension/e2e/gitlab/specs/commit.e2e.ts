import { $, browser, expect } from '@wdio/globals'
import { DIFF_PANEL_TAG } from '../../../src/platform/injectedElements'
import { loadSeededUrls } from '../SeededUrls'
import { signInAsRoot } from './GitlabSession'

describe('Self-managed GitLab: commit page', () => {
  before(signInAsRoot)

  it('mounts a diff panel with a rendered diagram for a changed .bpmn file', async () => {
    await browser.url(loadSeededUrls().commit)
    const host = $(DIFF_PANEL_TAG)
    await host.waitForExist({ timeout: 45_000 })
    await host.scrollIntoView()
    await expect(host.shadow$('.djs-element')).toBeExisting()
  })
})
