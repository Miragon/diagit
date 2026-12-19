# Contributing

Thanks for helping improve the Diagit extension!

## Getting started

```bash
npm install
npm run dev            # live-reload the extension in Chrome
```

This opens a browser with the extension pre-loaded and hot-reloads on every
change. For Firefox:

```bash
npm run dev -w @diagit/extension -- -b firefox
```

## Repository layout

This is an npm-workspaces monorepo:

| Package              | What it is                                                                  |
| -------------------- | --------------------------------------------------------------------------- |
| `packages/bpmn-diff` | Framework-free BPMN parsing (bpmn-moddle) + the semantic diff. No DOM.      |
| `packages/extension` | The [WXT](https://wxt.dev) extension: content scripts, options, background. |

The diff is deliberately isolated in `bpmn-diff` so it is unit-tested in plain Node,
independently of the extension that renders it.

## Development

```bash
# quality gates
npm test               # unit + DOM-component tests (vitest)
npm run typecheck
npm run lint       # Oxlint, the only linter (adr/0001-oxlint-as-the-only-linter.md)
npm run lint:deps      # architecture guardrail (dependency-cruiser)
npm run knip           # unused files, exports & dependencies (knip)

# production build (both browsers) + zips
npm run build -w @diagit/extension
npm run zip   -w @diagit/extension

# artifact size budget (size-limit), needs a production build
npm run size
```

## End-to-end tests

`npm test` covers the pure logic (Node) and the injection DOM helpers (happy-dom).
On top of that, one [WebdriverIO](https://webdriver.io) suite loads the **real
built extension** into a browser and runs the same specs on **Chrome, Edge and
Firefox** (`packages/extension/e2e`). It serves GitHub-shaped fixture pages from a
local server (no live github.com) and asserts the diagram actually renders.
`accessibility.e2e.ts` runs [axe-core](https://github.com/dequelabs/axe-core) over the
panels (light and dark) and the standalone viewer and fails on any WCAG 2.2 AA violation.

```bash
# 1. build the extension in E2E mode (its view router also matches localhost)
npm run e2e:build -w @diagit/extension
# 2. run the suite (defaults to every browser that's installed)
npm run test:e2e  -w @diagit/extension
```

Pick a subset of browsers, or **see it run**:

```bash
WDIO_BROWSERS=chrome npm run test:e2e -w @diagit/extension  # just one browser
WDIO_HEADED=1        npm run test:e2e -w @diagit/extension  # visible browser window
WDIO_SCREENSHOTS=1   npm run test:e2e -w @diagit/extension  # PNG per test
```

`WDIO_HEADED=1` opens a real window (the specs run fast, so drop a `browser.debug()`
into one to freeze it and look). It is for a person debugging at the screen only.
`WDIO_SCREENSHOTS=1` writes a PNG of each test's end state (the rendered diagram
above the host DOM) to `packages/extension/.output/e2e-screenshots/`, which works
headless too and is uploadable as a CI artifact.

> Re-run `e2e:build` after changing extension code: the suite drives the built
> `.output` extension, not your source directly. CI runs this suite per browser
> (Chrome & Edge required, Firefox soaking).

### In a container (real display, no window)

Some behaviour needs a real display, such as the Fullscreen API with user activation or
a headed Firefox. Run the suite headed in a Linux container under Xvfb instead of on
your screen:

```bash
npm run test:e2e:container -w @diagit/extension
```

It builds the image `diagit-browser-checks` (`packages/extension/e2e/container/Containerfile`),
installs the dependencies into throwaway volumes (one set per run, so worktrees never share them), builds the extension in E2E mode and runs
the suite on Chromium and Firefox ESR. Edge is not part of it, because Chrome and Edge
have no Linux build for arm64; CI covers both. `WDIO_BROWSERS` and `WDIO_SCREENSHOTS`
are passed through. It uses podman; Docker takes the same arguments.

Any other browser script runs the same way, for example a one-off Playwright check:

```bash
podman run --rm --init -v "$PWD":/work diagit-browser-checks \
  xvfb-run -a -s "-screen 0 1920x1200x24" node my-check.mjs
```

Keep `--init`: as the first process of the container, `xvfb-run` otherwise waits
forever for its display. Fonts and rendering differ from macOS, so store and product
shots stay with the `product-shots` skill of miragon-brand.

### No visible browser windows

Automated browser runs are headless or run in the container above: the e2e suite,
the Playwright scripts in `docs/shots/` and every one-off check by a developer or a
coding agent. A visible window takes the focus away from whoever works on the machine.
Never use `headless: false` or `WDIO_HEADED` in scripts, CI or agent runs. Manual
exploratory testing by a person may of course use a visible browser.

### Drift canary (real github.com)

The fixture suite tests _our_ logic against a copy of GitHub's DOM, so it can't
notice GitHub changing its real markup. A separate **canary** covers that: it
loads the extension against public github.com pages of this repo (among them the
demo PR #12 and its head commit) and checks the diagram still injects. Every GitHub selector lives in one file per host
(`src/git-hosts/github/githubSelectors.ts`, `gitlab/gitlabSelectors.ts`), so a drift fix is a
one-file change.

```bash
npm run build       -w @diagit/extension   # normal build (real github.com)
npm run test:e2e:live -w @diagit/extension # WDIO_LIVE against real github.com
```

It runs **daily** (`.github/workflows/canary.yml`), **not** on PRs. Real GitHub
is A/B-tested and occasionally flaky, so it must never block a merge. A failed
scheduled run opens an issue labelled `canary`, or comments on the open one. When
it goes red, GitHub changed its DOM: update the selector file (and refresh the
fixtures), then close the issue.

### Self-managed GitLab (nightly)

The canary above only covers github.com. A second suite covers GitLab: it starts GitLab CE in a
container, seeds a private project (a BPMN file, a merge request that changes it and a commit),
signs in as `root` and checks that the viewer and the diff panels render on the blob page, the
merge request diffs and the commit page (`packages/extension/e2e/gitlab`).

```bash
npm run e2e:build      -w @diagit/extension   # E2E build, the specs drive `.output`
npm run test:e2e:gitlab -w @diagit/extension  # start, seed, run the specs, remove the container
```

It runs on the host in headless Chrome, with `docker` or, via `CONTAINER_ENGINE=podman`, podman. The first start
pulls the image (about 1.5 GB) and boots in two to five minutes. `KEEP_GITLAB=1` keeps the container for
debugging (remove it with `e2e/gitlab/stop.sh`), `GITLAB_IMAGE_TAG` pins a GitLab version, and `WDIO_BROWSERS=firefox` switches to Firefox. When the run fails, the GitLab log lands in
`packages/extension/.output/gitlab-e2e/gitlab.log`.

It runs **nightly** (`.github/workflows/gitlab-e2e.yml`) and on demand through _Run workflow_, which takes an
`image-tag` to reproduce a failure against a pinned GitLab version. It never runs on PRs or pushes.
The run uploads a screenshot per test as an artifact. A failed nightly run opens an issue labelled
`gitlab-e2e`, or comments on the open one.

## Loading the extension unpacked

You don't need the Chrome Web Store / AMO to run this. Load the built extension
directly. Build it once (`npm run build -w @diagit/extension`), which
produces two artifacts:

- `packages/extension/.output/chrome-mv3`: for **all Chromium browsers**
- `packages/extension/.output/firefox-mv3`: for **Firefox and its forks**

> For active development, prefer `npm run dev` (Chromium) or
> `npm run dev -w @diagit/extension -- -b firefox`. It hot-reloads
> instead of requiring a rebuild + reload for each change.

### Chromium browsers (Chrome, Edge, Vivaldi, Brave, Opera, Arc, …)

They all load the **same** `chrome-mv3` folder. Open your browser's extensions
page, turn on **Developer mode**, then click **Load unpacked** and select
`packages/extension/.output/chrome-mv3`.

| Browser        | Extensions page        |
| -------------- | ---------------------- |
| Chrome         | `chrome://extensions`  |
| Edge           | `edge://extensions`    |
| Vivaldi        | `vivaldi://extensions` |
| Brave          | `brave://extensions`   |
| Opera          | `opera://extensions`   |
| Chromium / Arc | `chrome://extensions`  |

The extension stays installed across restarts. After a rebuild, hit **↻ Reload**
on the extension card to pick up changes.

### Firefox (and forks: LibreWolf, Waterfox, Zen, …)

- **Quick / temporary** (simplest, but removed when you close the browser):
  open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** →
  select `packages/extension/.output/firefox-mv3/manifest.json`.
- **Permanent:** Firefox only installs **signed** add-ons persistently. Either
  submit the zip to [AMO](https://addons.mozilla.org) for signing, or use
  **Firefox Developer Edition / Nightly**, set `xpinstall.signatures.required` to
  `false` in `about:config`, then install the packaged zip from
  `npm run zip -w @diagit/extension` (`.output/*.zip`).

### After installing

`gitlab.com` and `github.com` work immediately. For a **self-hosted** GitLab EE /
GitHub Enterprise instance, open a `.bpmn` file (or a merge request) there and
click the extension's toolbar icon (or right-click the page → _Enable Diagit on this
domain_) to grant access to just that site. You can also
manage domains in the options page.

## Before you open a PR

Please make sure these pass:

```bash
npm test          # unit tests
npm run typecheck
npm run lint
npm run lint:deps  # architecture boundaries
npm run knip       # unused files, exports & dependencies
npm run test:mutation  # StrykerJS on packages/bpmn-diff (about 30 s), also nightly in CI
npm run format     # prettier
```

## Conventions

- **Commits & PR titles** follow [Conventional Commits](https://www.conventionalcommits.org/)
  (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, …). The PR title is checked in
  CI and drives the automated release notes (release-please).
- **Architecture**: keep `packages/bpmn-diff` free of DOM and bpmn-js: it's the pure,
  testable diff core. The layering is enforced by dependency-cruiser in both
  packages (`npm run lint:deps`).
- **Classes first**: behaviour lives in classes; pure helpers go to a `utils/`
  folder. Oxlint rejects top-level functions anywhere else (JS plugin in
  `config/oxlint-plugins/`).
- Mutation testing: StrykerJS mutates `packages/bpmn-diff/src` and fails below the `break`
  threshold in `stryker.config.json` (70 %, the score was 72 % when it came in). A surviving mutant
  means a test is missing; raise the threshold when the score rises, never lower it. Stryker runs
  from the repository root and reads no tsconfig, because its tsconfig rewrite uses an API that
  TypeScript 7 no longer has.
- Lint rules live in `.oxlintrc.json`. No inline disable comment (a test fails on it); an
  exception goes into `.oxlintrc.json` with its reason. A new rule or exception gets a fixture in
  `test/fixtures/lint` in the same change (checked by `lintRulesFire.test.ts`).
- **Dependencies** are pinned to exact versions. npm installs no version younger than 7 days
  (`min-release-age` in `.npmrc`) and runs a dependency's install script only if `allowScripts` in
  `package.json` names it. Both need npm 11.16 or newer, which ships with Node 24. When `npm ci`
  stops on a new install script, decide whether it may run and add it to `allowScripts`.
- Every surface follows the Miragon design system. Colours come from the vendored
  tokens in `packages/extension/src/platform/theme/` as `--cd-ui-*` roles, never as raw values;
  the git host only decides light or dark. CI checks this with brand-lint (job `brand`). Details
  and the update path are in `CLAUDE.md`.

## Known error: store publish fails right after a release

The Chrome Web Store and Edge Add-ons reject a new upload while an older version is still in
review. If two releases follow each other closely, the job `publish (chrome)` or `publish (edge)`
of the `Release` workflow can fail with errors like these:

- Chrome: `You may not edit or publish an item that is in review.`
- Edge: `Can't publish extension as your extension submission is in progress.` or just
  `An error occurred while performing the operation`

The new bundle is fine. Wait until the review ends, or cancel it in the
[Chrome Developer Console](https://chrome.google.com/webstore/devconsole) or the
[Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview). On Edge, a
cancellation takes 5–10 minutes. Then re-run the failed jobs of the run.

## Where things live

- `packages/bpmn-diff/src/domain`: the diff algorithm (pure).
- `packages/bpmn-diff/src/adapter`: BPMN XML → parsed model (bpmn-moddle).
- `packages/extension/entrypoints`: one-line WXT entrypoints that wire the classes below.
- `packages/extension/src/views`: what the user sees, one folder per view: `blob-viewer`
  (diagram above a file), `diff-viewer` (before/after diff in PRs/MRs), `standalone-viewer`,
  `options`, plus the `view-router` that picks the view for a page. Views never import each other.
- `packages/extension/src/notations`: one folder per notation behind the `Notation`
  interface (descriptor, viewer, CSS, optional differ); each folder's `descriptor.ts` and
  `notationCatalog.ts` are light and import-safe, everything else loads a renderer. Only views
  pick a registry (`allNotations`, `diffableNotations`), so each bundle carries just the
  renderers it needs.
- `packages/extension/src/git-hosts`: where files come from: one folder per git host behind the
  `GitHost` interface (routes, REST API, DOM scanner, blob page, diff pages), the `DiffSource`
  seam, the `HostRegistry` and `self-hosted/` instance access.
- `packages/extension/src/background`: the background worker (fetch proxy, script injection).
- `packages/extension/src/platform`: the browser runtime everything builds on: messaging,
  settings, the content-script `HostPage`, shared UI and `utils/`. It imports nothing outside itself.

Imports point down: `views` / `background` → `notations` / `git-hosts` → `platform`. The rules live in
`packages/extension/.dependency-cruiser.cjs`.

### Adding a git host

Create `src/git-hosts/<host>/` with a class implementing `GitHost`, register it in
`src/git-hosts/hosts.ts`, and add one entrypoint per view script it declares
(`<host>-blob-<group>.content.ts` per notation group, `<host>-pr.content.ts`, …). Add its API
origin to `host_permissions` in `wxt.config.ts` when it is cross-origin. Its `fetchRules` tell the background worker which API
the host's pages may call with auth and where a raw-file redirect may end; `null` when it has none.
Code outside the host folder may use only the files listed in `GIT_HOST_PUBLIC_API` in
`packages/extension/.dependency-cruiser.cjs`; add the host's class there.

### Adding a notation

Every notation lives in its own folder `src/notations/<notation>/` and never imports another notation
(`notations-stay-isolated` in `.dependency-cruiser.cjs`):

1. `descriptor.ts` with id, label, file extensions and `scriptGroup`, listed in
   `notationCatalog.ts`. It must stay free of viewer imports, because git hosts load it to
   detect files. A blob page loads only the content script of the group of its file, so the
   group decides which renderers share a script (`BLOB_SCRIPT_GROUPS`).
2. A class implementing `Notation` (viewer, CSS), registered in `allNotations.ts` and in the
   list of its group in `src/views/blob-viewer/utils/`. A
   diagram-js based renderer extends `DiagramJsNotation` and only creates the diagram and
   imports the file (see `wardley-map/WardleyMapNotation.ts`). Any other renderer implements
   `DiagramViewer` itself (see `excalidraw/ExcalidrawViewer.ts`).
3. For diff support: a `packages/<notation>-diff` workspace with the framework-free diff
   (like `packages/bpmn-diff`), a `DiagramDiffer` in the notation folder, `diffable: true`
   and an entry in `diffableNotations.ts`.

The registry tests check that the lists stay in sync.
