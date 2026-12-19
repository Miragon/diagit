# CLAUDE.md

Read `CONTRIBUTING.md` for setup, checks, conventions and where things live.

## Design system (mandatory)

All UI and visual work follows the Miragon design system for products. The source of truth is the
skill `miragon-brand:modeler-tool-design` in Miragon/corporate-identity. It loads on UI work once
the plugin is installed (`.claude/settings.json` enables it). Copy and tone follow
`miragon-brand:brand-tone`, the docs site `miragon-brand:docs-site`, icons `miragon-brand:icon-design`.

- Tokens come unchanged from the skill: `cd-tokens.generated.css`, `cd-tokens.generated.json` and
  `cd-canvas.css` in `packages/extension/src/platform/theme/`. Never fork a hex value, never edit
  a vendored file. Components use the `--cd-ui-*` roles only.
- Diagit lives inside a foreign page (GitHub, GitLab). The host decides only the mode:
  `detectHostTheme` sets `data-cd-theme` (light or dark) on the panel root. Host colours, host
  fonts and host tokens (Primer, GitLab) are never taken over, except in the code block below.
  The extension's own pages (options, standalone viewer, alert) use `data-cd-theme="system"`.
- Dark surfaces are black and the neutral steps, never tinted. Green and amber are fills with a
  contour in `--cd-schwarz` on light, never a thin stroke or text there.
- Known deviation, decided for now: fonts stay the system stacks (and the bpmn-js / dmn-js
  defaults on the canvas) instead of Geist. Function icons come from Lucide with stroke 2.5. The
  app icon is the comet on blue.
- Known deviation, decided: the code block under a diff panel (`.diagit-change-xml` in
  `diff.css`) looks like the host's own diff. It only shows a filtered part of what GitHub or
  GitLab would show, so reviewers should recognise it at once. It takes the host's code font
  through its CSS variable and tints added and removed lines in light and dark (mixed from the
  status colours, inside `brand-lint-disable`). Everything that is Diagit's own layer (canvas,
  toolbars, options, viewer) follows the design system.
- UI copy is English, sentence case, with the shared terms from §2 of the guide.

The files copied from miragon-brand (brand-lint, the design tokens and `cd-canvas.css`) are
listed in `.miragon/brand-assets.yaml`, their checksums in `.miragon/brand-assets.sha256`. Never
edit a copy by hand.

Checks: `sha256sum -c .miragon/brand-assets.sha256` (copies unchanged since the last copy) and
`node .miragon/brand-lint/brand-lint.mjs .` (hard brand rules). Both run in CI (job `brand`).

To update to a new miragon-brand release: update the plugin, run
`node <miragon-brand>/scripts/brand-assets.mjs --check` to see which copies are behind, then
`node <miragon-brand>/scripts/brand-assets.mjs` (copies every file, writes `skillVersion` and the
checksums), run `listing.mjs --check` of the product-shots skill for `.miragon/product-shots.yaml`,
bump `@miragon/docs-starter` in `docs/` if a new docs kit is out, then build, test and look at the views in
light and dark.

## Lint

Oxlint is the only linter (`npm run lint`, `.oxlintrc.json`, `adr/0001-oxlint-as-the-only-linter.md`).
Never add a disable comment, `@ts-ignore` or `@ts-expect-error`, and never weaken or switch off a rule
to get green: fix the code. An exception is the user's decision and goes into `.oxlintrc.json` with
its reason. Every rule has a fixture in `test/fixtures/lint` that must break it; a new rule or
exception gets its fixture in the same change. Claude Code asks before it edits the lint, type,
dependency and install configuration (`.claude/settings.json`).

Tests that test (Oxlint's vitest rules): every test asserts, with no `if`, ternary or `??` around
or inside it, and none is `.only` or `.skip`. Logic a test needs goes into a named helper or a
one-off mock (`mockResolvedValueOnce`, `mockRejectedValueOnce`).

Size limits in `packages/*/src` and `entrypoints` (`adr/0002-complexity-limits-as-a-regression-guard.md`):
complexity 10, nesting depth 3, 6 parameters, 60 lines per function, 300 lines per file. When a limit fires, split the
function; never raise the limit.

Oxlint also runs the clean-code rules of its `unicorn`, `import` and `promise` plugins that the
code meets today (listed in `.oxlintrc.json`, each with a fixture under
`test/fixtures/lint/rules/<plugin>/<rule>.ts`). A new rule gets a fixture there.

`npm run lint` is type-aware (oxlint-tsgolint). Every promise is awaited or returned, or started
with `void` and handled inside an `async` method. There are no `.then`, `.catch` or `.finally`
chains: `settledOr` and `logFailure` in `platform/utils/settled.ts` cover the fallback and log
cases. Loops are `for…of`, not `forEach`. A method passed on without its object is declared as a
function property.

## Browser automation

Every automated browser run is headless or runs in the e2e container
(`npm run test:e2e:container -w @diagit/extension`, recipe in `CONTRIBUTING.md`). Never
`headless: false` or `WDIO_HEADED`: a visible window takes the focus away from the person at the
machine.
