// Puts a screenshot into a drawn browser window: a title bar with the tab, the address bar and
// the page below it, rounded, with a soft shadow on a transparent ground. The docs show it on the
// .shot card, so it reads as a real window in light and dark mode. Colours are the light roles of
// the design tokens; the window stays light because the pages in it are light.
/* global Buffer, Image */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const tokens = readFileSync(
  resolve('packages/extension/src/platform/theme/cd-tokens.generated.css'),
  'utf8',
)
const appIcon = readFileSync(resolve('packages/extension/public/icon/icon.svg'), 'base64')
const shadowSpace = 32

const escapeHtml = (text) =>
  text.replaceAll(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`)

const lockIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`
const navigationIcons = ['m15 18-6-6 6-6', 'm9 18 6-6-6-6', 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5']
  .map((path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`)
  .join('')

function windowHtml({ base64, width, height, url, title, ownPage }) {
  const [scheme, address] = url.includes('://') ? url.split('://') : ['', url]
  const [host, ...rest] = address.split('/')
  const prefix = scheme ? `${scheme}://` : ''
  const path = rest.length > 0 ? `/${rest.join('/')}` : ''
  const favicon = ownPage
    ? `<img class="favicon" src="data:image/svg+xml;base64,${appIcon}" alt="" />`
    : '<span class="favicon favicon-host"></span>'
  return `<!doctype html>
<html data-cd-theme="light"><head><meta charset="utf-8" /><style>
${tokens}
html, body { margin: 0; background: transparent; }
body {
  padding: ${shadowSpace}px;
  font: 13px/1 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  color: var(--cd-ui-text);
}
.window {
  width: ${width}px;
  border-radius: 12px;
  overflow: hidden;
  background: var(--cd-ui-flaeche);
  box-shadow:
    0 0 0 1px rgb(29 29 29 / 0.12),
    0 2px 6px rgb(29 29 29 / 0.06),
    0 14px 28px -8px rgb(29 29 29 / 0.22);
}
.tabs {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  height: 42px;
  padding: 0 14px;
  background: var(--cd-ui-grund);
}
.lights { display: flex; gap: 8px; align-self: center; }
.lights span {
  width: 12px; height: 12px; border-radius: 50%;
  background: var(--cd-linie);
  box-shadow: inset 0 0 0 1px rgb(29 29 29 / 0.08);
}
.tab {
  display: flex; align-items: center; gap: 8px;
  width: 260px; height: 34px; padding: 0 12px;
  border-radius: 10px 10px 0 0;
  background: var(--cd-ui-flaeche);
  box-shadow: 0 -1px 0 0 rgb(29 29 29 / 0.06);
}
.tab span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.favicon { width: 16px; height: 16px; border-radius: 4px; flex: none; }
.favicon-host { background: var(--cd-linie); }
.bar {
  display: flex; align-items: center; gap: 14px;
  height: 44px; padding: 0 14px;
  border-bottom: 1px solid var(--cd-ui-linie);
}
.nav { display: flex; gap: 12px; }
svg {
  width: 16px; height: 16px; fill: none; stroke: var(--cd-ui-text-leise);
  stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round;
}
.address {
  flex: 1; display: flex; align-items: center; gap: 8px;
  height: 30px; padding: 0 12px; border-radius: 15px;
  background: var(--cd-ui-grund);
  color: var(--cd-ui-text-leise);
  white-space: nowrap; overflow: hidden;
}
.address svg { width: 13px; height: 13px; }
.address b { font-weight: 400; color: var(--cd-ui-text); }
.page { display: block; width: ${width}px; height: ${height}px; }
</style></head><body>
<div class="window">
  <div class="tabs">
    <div class="lights"><span></span><span></span><span></span></div>
    <div class="tab">${favicon}<span>${escapeHtml(title)}</span></div>
  </div>
  <div class="bar">
    <div class="nav">${navigationIcons}</div>
    <div class="address">${ownPage ? '' : lockIcon}<span>${escapeHtml(prefix)}<b>${escapeHtml(host)}</b>${escapeHtml(path)}</span></div>
  </div>
  <img class="page" src="data:image/png;base64,${base64}" alt="" />
</div>
</body></html>`
}

// `png` is a screenshot at `scale` device pixels per CSS pixel; the framed result keeps that scale.
// `url` is shown as given (github.com/… without a scheme, chrome-extension://… with it), `ownPage` marks one of Diagit's own pages (app icon, no lock).
export async function frameInWindow(page, png, { url, title, ownPage = false, scale = 2 }) {
  const size = await page.evaluate(async (base64) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    return { width: image.width, height: image.height }
  }, Buffer.from(png).toString('base64'))
  const viewport = page.viewportSize()
  await page.setViewportSize({ width: size.width / scale + 2 * shadowSpace, height: 400 })
  await page.setContent(
    windowHtml({
      base64: Buffer.from(png).toString('base64'),
      width: size.width / scale,
      height: size.height / scale,
      url,
      title,
      ownPage,
    }),
  )
  await page.locator('img.page').evaluate((image) => image.decode())
  const framed = await page.screenshot({ fullPage: true, omitBackground: true })
  await page.setViewportSize(viewport)
  return framed
}
