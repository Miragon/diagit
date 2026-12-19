import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * No inline lint suppressions (adr/0001-oxlint-as-the-only-linter.md). Oxlint honours disable
 * comments and has no switch to ignore them, so this test fails on any of them. An exception goes
 * into .oxlintrc.json, where it is reviewed. The TypeScript directives are covered by Oxlint's
 * ban-ts-comment.
 */
const REPOSITORY_ROOT = fileURLToPath(new URL('../../../../', import.meta.url))
const SOURCES = '**/*.{ts,tsx,mts,cts,js,mjs,cjs,vue}'
const NOT_OURS = new Set(['node_modules', '.git', '.wxt', '.output', 'dist', 'coverage', 'cache'])
const NOT_LINTED = ['.miragon/brand-lint', 'guardrails/fixtures']
const SUPPRESSION = new RegExp(['(es|ox)lint', '-(disable|enable)'].join(''))
const FIXTURE_ROOT = join(REPOSITORY_ROOT, 'guardrails', 'fixtures', 'guards', 'suppression')

function isSkipped(path: string): boolean {
  return (
    path.split('/').some((segment) => NOT_OURS.has(segment)) ||
    NOT_LINTED.some((folder) => path.startsWith(folder))
  )
}

function sourcesIn(root: string): string[] {
  return globSync(SOURCES, { cwd: root, exclude: isSkipped })
}

function suppressedFiles(root: string): string[] {
  return sourcesIn(root).filter((file) => SUPPRESSION.test(readFileSync(join(root, file), 'utf8')))
}

describe('lint suppression guard', () => {
  it('finds no inline lint suppression in the sources', () => {
    expect(sourcesIn(REPOSITORY_ROOT).length).toBeGreaterThan(100)
    const violations = suppressedFiles(REPOSITORY_ROOT)
    expect(violations, violations.join('\n')).toEqual([])
  })

  it('fires on its fixture', () => {
    expect(suppressedFiles(FIXTURE_ROOT)).toEqual(['src/disable-comment.ts'])
  })
})
