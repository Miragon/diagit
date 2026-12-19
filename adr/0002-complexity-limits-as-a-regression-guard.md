# 0002: Complexity and size limits as a regression guard

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

More and more of Diagit's code is written by AI agents. Asked for a change, an agent tends to grow
the function it touches rather than split it. dependency-cruiser guards which folder may use which;
nothing guarded the size of what is inside a file.

## Decision

Oxlint ([ADR 0001](0001-oxlint-as-the-only-linter.md)) fails on every function in
`packages/*/src` and `packages/extension/entrypoints` with:

- a cyclomatic `complexity` above 10;
- a `max-depth` above 3;
- more than 6 parameters (`max-params`);
- more than 60 lines (`max-lines-per-function`, blank and comment lines not counted);
- more than 300 lines in a file (`max-lines`, counted the same way). `DiffPanel.ts` (438 lines)
  is the one exception, written into `.oxlintrc.json` until the central diff view is split.

Tests, the e2e suite and the docs tooling are exempt: a long test or fixture server costs a reader
less than a long production function.

The limit for parameters is 6, not 3 as in process-engine-blueprints. In Diagit's class style a
constructor takes its collaborators and test seams as parameters. With 3, 33 places fired, almost
all of them constructors; three constructors take 6 today. Six functions above the limits were
split when the rules came in.

A limit changes only on purpose, in a pull request of its own. When one fires, the function is
split. Claude Code asks before it edits `.oxlintrc.json` (`.claude/settings.json`).

## Consequences

- **Positive:** a function cannot quietly grow past a size a reader can hold in their head, and an
  agent gets that feedback from `npm run lint`, before a review.
- **Negative / trade-offs:** optional chaining and `??` count towards `complexity`, so code at the
  loosely typed bpmn-js boundary reaches the limit sooner and is split into smaller methods.
