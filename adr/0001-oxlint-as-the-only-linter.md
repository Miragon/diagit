# 0001: Oxlint as the only linter

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

Diagit linted with ESLint 10 and typescript-eslint. typescript-eslint supports TypeScript below 6.1
only (typescript-eslint#10940): under TypeScript 7, `eslint .` stops with "typescript-eslint does
not support TS 7.0". The linter blocked the TypeScript update.

Oxlint ships the ESLint core and typescript-eslint rules natively and does not depend on the
TypeScript compiler API. On a test file with 8 planted violations it reported the same 8 as the
ESLint configuration. On the real code it found what ESLint missed: an unused private field and
two `curly` violations in a `.vue` file, which ESLint did not lint at all. It also reported one
false positive, a private member that a static method reads on another instance; the code was
rewritten instead of suppressing it. Linting takes about 0.2 s instead of 2 s.

## Decision

We lint with Oxlint only (`npm run lint` = `oxlint --deny-warnings`, configured in
`.oxlintrc.json`) and use TypeScript 7:

- the `correctness` category plus the rules of ESLint's and typescript-eslint's `recommended` sets
  outside it, `curly`, `max-classes-per-file`, `no-unused-vars` with the `_` prefix, and `no-undef`
  for plain JavaScript;
- `no-explicit-any` and `no-non-null-assertion` stay off, as before: the bpmn-js, diagram-js and
  moddle APIs are loosely typed;
- "classes first" (top-level functions only in `utils/` and `.d.ts`) is the JS plugin
  `config/oxlint-plugins/class-first.mjs`, because Oxlint has no `no-restricted-syntax`.

Oxlint honours inline disable comments and cannot be told to ignore them, so a vitest guard
(`packages/extension/test/guardrails/noLintSuppressions.test.ts`) fails on any of them. An
exception is written into `.oxlintrc.json`, with a comment that gives the reason. Every configured
rule has a fixture in `guardrails/fixtures/lint` that must break it
(`packages/extension/test/guardrails/lintRulesFire.test.ts`), so a rule that stops firing, after an
Oxlint update for example, fails the tests.

dependency-cruiser, knip and Prettier stay as they are; they run unchanged under TypeScript 7.

## Consequences

- **Positive:** TypeScript 7 is possible; `.vue` files are linted; a weakened or broken rule
  fails a test, not silently.
- **Negative / trade-offs:** JS plugins are still alpha in Oxlint; the fixture test catches a
  breaking update. ESLint's `no-useless-assignment` is only in Oxlint's nursery and stays off.
  ESLint's plugin ecosystem is reachable only through JS plugins.
- **Neutral:** typed lint rules run through oxlint-tsgolint (`--type-aware`, about 2.5 s):
  `no-floating-promises`, `no-misused-promises`, `no-unnecessary-type-assertion` and
  `unbound-method`, plus the typed rules of the `correctness` category. In tests,
  `unbound-method` and `no-misused-spread` are off: `expect(vi.mocked(api).method)` and test
  doubles cast `as Location` are reported although nothing is lost. The `no-unsafe-*` rules stay
  off: they report more than 1500 places, caused by `any` at the bpmn-js boundary.
