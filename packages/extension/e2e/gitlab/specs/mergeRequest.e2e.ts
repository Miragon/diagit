import { $, browser, expect } from '@wdio/globals'
import { DIFF_PANEL_TAG } from '../../../src/platform/injectedElements'
import { loadSeededUrls } from '../SeededUrls'
import { signInAsRoot } from './GitlabSession'

describe('Self-managed GitLab: merge request diffs', () => {
  before(signInAsRoot)

  it('injects a diff panel with a rendered diagram', async () => {
    await browser.url(loadSeededUrls().mergeRequestDiffs)
    const host = $(DIFF_PANEL_TAG)
    await host.waitForExist({ timeout: 45_000 })
    await host.scrollIntoView()
    await expect(host.shadow$('.djs-element')).toBeExisting()
  })
})
