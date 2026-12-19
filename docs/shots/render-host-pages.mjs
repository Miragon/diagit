// Renders Diagit on GitHub-shaped pages and its own pages with the real extension:
// the file page and the Plain and Diff view of a pull request (the e2e fixture pages in
// packages/extension/e2e/fixtures/host-dom, base and head from docs/shots/models), the
// options page and the standalone viewer. The shots of whole pages sit in a drawn browser
// window (window.mjs). Writes PNGs to docs/public/shots/.
// Run from the repo root after `WXT_E2E=1 npx wxt build` in packages/extension:
//   node docs/shots/render-host-pages.mjs
/* global URL, console, window */
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { cropToContent } from './crop.mjs'
import { frameInWindow } from './window.mjs'

const extension = resolve('packages/extension/.output/chrome-mv3')
const hostDom = resolve('packages/extension/e2e/fixtures/host-dom')
const fixtures = resolve('packages/extension/e2e/fixtures')
const models = resolve('docs/shots/models')
const out = resolve('docs/public/shots')
const port = 4317
const baseSha = 'base0000000000000000000000000000000000000'
const headSha = 'head1111111111111111111111111111111111111'
const api = '/api/v3/repos/octo/flows'

const json = (body) => ['application/json', JSON.stringify(body)]
const routes = new Map([
  [
    `${api}/pulls/1`,
    () =>
      json({
        base: { sha: baseSha, repo: { full_name: 'octo/flows' } },
        head: { sha: headSha, repo: { full_name: 'octo/flows' } },
      }),
  ],
  [`${api}/compare/${baseSha}...${headSha}`, () => json({ merge_base_commit: { sha: baseSha } })],
  [`${api}/pulls/1/files`, () => json([{ filename: 'flows/order.bpmn', status: 'modified' }])],
])

function fileFor(path) {
  if (path.includes('/raw/')) {
    const model = path.includes(baseSha) ? 'order-base.bpmn' : 'order-head.bpmn'
    return ['application/xml', readFileSync(join(models, model))]
  }
  const page = path.includes('/blob/') ? 'blob.html' : 'pr.html'
  return ['text/html; charset=utf-8', readFileSync(join(hostDom, page))]
}

const server = createServer((request, response) => {
  const path = decodeURIComponent(request.url.split('?')[0])
  const route = routes.get(path)
  const [type, body] = typeof route === 'function' ? route() : fileFor(path)
  response.writeHead(200, { 'content-type': type })
  response.end(body)
})
await new Promise((done) => server.listen(port, done))

const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'diagit-')), {
  channel: 'chromium',
  headless: true,
  viewport: { width: 1200, height: 900 },
  deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
})
const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'))
const extensionPage = (name) => `chrome-extension://${new URL(worker.url()).host}/${name}`
const page = await context.newPage()
// The id of the Chrome Web Store listing, so the address bar shows what readers see.
const extensionId = 'bjphfmmlciflmdcnpfpbnkmgnkiabfdh'

async function save(name, png) {
  writeFileSync(join(out, name), png)
  console.log(name)
}

// The fixture pages carry only the hooks Diagit keys on. A margin and a quiet file header
// let the shot read as a page, not as a bare panel.
const pageStyle = `
  body { padding: 20px 28px; font: 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
  [data-diff-header-wrapper] {
    padding: 10px 14px; border: 1px solid #E6E2E2; border-radius: 6px 6px 0 0; background: #F9F7F7;
  }
  [data-diff-header-wrapper] h3 { margin: 0; font: 600 13px ui-monospace, SFMono-Regular, Menlo, monospace; }
  .diff-body { padding: 0; }
`
async function shootDown(page, locator, margin) {
  const box = await locator.boundingBox()
  return page.screenshot({
    clip: {
      x: 0,
      y: 0,
      width: page.viewportSize().width,
      height: Math.ceil(box.y + box.height + margin),
    },
  })
}

await page.setViewportSize({ width: 1100, height: 900 })
await page.goto(`http://localhost:${port}/octo/flows/blob/main/flows/order.bpmn`)
await page.addStyleTag({ content: pageStyle })
await page.locator('.djs-element').first().waitFor({ state: 'attached', timeout: 20_000 })
await page.waitForTimeout(1000)
const filePage = await shootDown(page, page.locator('diagit-viewer'), 20)
await save(
  'file-page.png',
  await frameInWindow(page, filePage, {
    url: 'github.com/octo/flows/blob/main/flows/order.bpmn',
    title: 'flows/order.bpmn at main · octo/flows',
  }),
)

await page.setViewportSize({ width: 1200, height: 900 })
await page.goto(`http://localhost:${port}/octo/flows/pull/1/files`)
await page.addStyleTag({ content: pageStyle })
const panel = page.locator('diagit-diff')
await panel
  .locator('.diagit-segmented button[aria-pressed="true"]', { hasText: 'Diff' })
  .waitFor({ timeout: 20_000 })
await panel.getByRole('button', { name: 'Plain' }).click()
await panel.locator('.diagit-diff-single .djs-element').first().waitFor({ state: 'attached' })
await page.waitForTimeout(1000)
await save('notations/bpmn-plain.png', await cropToContent(page, await panel.screenshot()))
await panel.getByRole('button', { name: 'Diff' }).click()
await page.waitForTimeout(1500)
await save('notations/bpmn-diff.png', await cropToContent(page, await panel.screenshot()))
const pullRequest = await shootDown(page, panel, 20)
await save(
  'pr-diff.png',
  await frameInWindow(page, pullRequest, {
    url: 'github.com/octo/flows/pull/1/files',
    title: 'Add payment step by octo · Pull Request #1',
  }),
)

await page.setViewportSize({ width: 960, height: 620 })
await page.goto(extensionPage('options.html'))
await page.waitForTimeout(800)
// docs/self-hosted.md shows this section and the GitHub access below it.
await page.getByRole('heading', { name: 'Self-hosted instances' }).evaluate((heading) => {
  const card = heading.closest('section') ?? heading
  window.scrollBy(0, card.getBoundingClientRect().top - 24)
})
await page.waitForTimeout(300)
const optionsTitle = await page.title()
await save(
  'options.png',
  await frameInWindow(
    page,
    await shootDown(
      page,
      page.locator('section', { has: page.getByRole('heading', { name: 'GitHub access' }) }),
      14,
    ),
    {
      url: `chrome-extension://${extensionId}/options.html`,
      title: optionsTitle,
      ownPage: true,
    },
  ),
)

await page.setViewportSize({ width: 1200, height: 720 })
await page.goto(extensionPage('viewer.html'))
await page.setInputFiles('input[type=file]', join(fixtures, 'sample.storm'))
await page.waitForTimeout(2500)
const viewerTitle = await page.title()
await save(
  'standalone-viewer.png',
  await frameInWindow(page, await page.screenshot(), {
    url: `chrome-extension://${extensionId}/viewer.html`,
    title: viewerTitle,
    ownPage: true,
  }),
)

await context.close()
server.close()
