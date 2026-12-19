import { spawnSync } from 'node:child_process'
import { cpSync, globSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

/**
 * Every lint rule we configured still fires (adr/0001-oxlint-as-the-only-linter.md). Each fixture
 * under test/fixtures/lint plants one violation, at a path that mirrors the repository so the
 * path-based rules apply. The fixtures are linted with the real .oxlintrc.json in a temporary copy,
 * and each must report exactly its rule. The `-allowed` fixtures prove an exception and stay clean.
 * A fixture at `rules/<plugin>/<rule>.<ext>` must report `<plugin>(<rule>)`.
 */
const REPOSITORY_ROOT = fileURLToPath(new URL('../../../../', import.meta.url))
const FIXTURES = join(REPOSITORY_ROOT, 'test', 'fixtures', 'lint')
const OXLINT = join(REPOSITORY_ROOT, 'node_modules', '.bin', 'oxlint')
const TSGOLINT = join(REPOSITORY_ROOT, 'node_modules', '.bin', 'tsgolint')

interface Diagnostic {
  readonly code: string
  readonly filename: string
}

const NAMED_BY_PATH = /^rules\/([^/]+)\/([^/.]+)\./

function ruleNamedByPath(fixture: string): [string, string] {
  const [, plugin, rule] = NAMED_BY_PATH.exec(fixture) ?? []
  return [fixture, `${plugin}(${rule})`]
}

const RULE_FIXTURES = globSync('rules/*/*', { cwd: FIXTURES }).map(ruleNamedByPath)

const EXPECTED_RULE_BY_FIXTURE: Readonly<Record<string, string>> = {
  ...Object.fromEntries(RULE_FIXTURES),
  'misc/curly.ts': 'eslint(curly)',
  'misc/curly.vue': 'eslint(curly)',
  'misc/max-classes-per-file.ts': 'eslint(max-classes-per-file)',
  'misc/no-unused-vars.ts': 'eslint(no-unused-vars)',
  'misc/ban-ts-comment.ts': 'typescript(ban-ts-comment)',
  'misc/preserve-caught-error.ts': 'eslint(preserve-caught-error)',
  'misc/no-undef.mjs': 'eslint(no-undef)',
  'misc/expect-expect.test.ts': 'vitest(expect-expect)',
  'misc/valid-expect.test.ts': 'vitest(valid-expect)',
  'misc/no-conditional-expect.test.ts': 'vitest(no-conditional-expect)',
  'misc/no-standalone-expect.test.ts': 'vitest(no-standalone-expect)',
  'misc/no-identical-title.test.ts': 'vitest(no-identical-title)',
  'misc/no-focused-tests.test.ts': 'vitest(no-focused-tests)',
  'misc/no-disabled-tests.test.ts': 'vitest(no-disabled-tests)',
  'packages/extension/e2e/specs/no-conditional-in-test.e2e.ts': 'vitest(no-conditional-in-test)',
  'packages/bpmn-diff/src/top-level-function.ts': 'class-first(no-top-level-functions)',
  'packages/bpmn-diff/src/top-level-arrow.ts': 'class-first(no-top-level-functions)',
  'packages/extension/entrypoints/top-level-function.ts': 'class-first(no-top-level-functions)',
  'misc/no-floating-promises.ts': 'typescript(no-floating-promises)',
  'misc/no-misused-promises.ts': 'typescript(no-misused-promises)',
  'misc/no-unnecessary-type-assertion.ts': 'typescript(no-unnecessary-type-assertion)',
  'misc/unbound-method.ts': 'typescript(unbound-method)',
  'packages/bpmn-diff/src/limits/complexity.ts': 'eslint(complexity)',
  'packages/bpmn-diff/src/limits/max-depth.ts': 'eslint(max-depth)',
  'packages/bpmn-diff/src/limits/max-params.ts': 'eslint(max-params)',
  'packages/bpmn-diff/src/limits/max-lines-per-function.ts': 'eslint(max-lines-per-function)',
  'packages/bpmn-diff/src/limits/max-lines.ts': 'eslint(max-lines)',
  'packages/bpmn-diff/src/limits/explicit-module-boundary-types.ts':
    'typescript(explicit-module-boundary-types)',
}

let workDir = ''
let diagnostics: Diagnostic[] = []

function lintFixtures(): Diagnostic[] {
  workDir = mkdtempSync(join(tmpdir(), 'diagit-lint-fixtures-'))
  cpSync(FIXTURES, workDir, { recursive: true })
  cpSync(join(REPOSITORY_ROOT, '.oxlintrc.json'), join(workDir, '.oxlintrc.json'))
  cpSync(join(REPOSITORY_ROOT, 'config'), join(workDir, 'config'), { recursive: true })
  const run = spawnSync(OXLINT, ['-c', '.oxlintrc.json', '--type-aware', '--format', 'json', '.'], {
    cwd: workDir,
    encoding: 'utf8',
    env: { ...process.env, OXLINT_TSGOLINT_PATH: TSGOLINT },
  })
  return (JSON.parse(run.stdout) as { diagnostics: Diagnostic[] }).diagnostics
}

function rulesIn(fixture: string): string[] {
  const rules = diagnostics.filter((d) => d.filename === fixture).map((d) => d.code)
  return [...new Set(rules)].sort()
}

describe('lint rules fire on their fixtures', () => {
  beforeAll(() => {
    diagnostics = lintFixtures()
  })
  afterAll(() => rmSync(workDir, { recursive: true, force: true }))

  it.each(Object.entries(EXPECTED_RULE_BY_FIXTURE))('%s reports %s', (fixture, rule) => {
    expect(rulesIn(fixture)).toEqual([rule])
  })

  it('reports nothing else, so the allowed fixtures stay clean', () => {
    const reported = [...new Set(diagnostics.map((d) => d.filename))].sort()
    expect(reported).toEqual(Object.keys(EXPECTED_RULE_BY_FIXTURE).sort())
  })
})
