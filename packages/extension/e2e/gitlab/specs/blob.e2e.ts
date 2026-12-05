import { $, browser, expect } from '@wdio/globals'
import { HOST_TAG } from '../../../src/platform/injectedElements'
import { loadSeededUrls } from '../SeededUrls'
import { signInAsRoot } from './GitlabSession'

describe('Self-managed GitLab: blob page', () => {
  before(signInAsRoot)

  it('injects and renders a BPMN diagram above the file view', async () => {
    await browser.url(loadSeededUrls().blob)
    const host = $(HOST_TAG)
    await host.waitForExist({ timeout: 45_000 })
    await expect(host.shadow$('.djs-element')).toBeExisting()
  })
})
