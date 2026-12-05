import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export interface SeededUrls {
  blob: string
  mergeRequestDiffs: string
  commit: string
}

const SEED_FILE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../.output/gitlab-e2e/seed.json',
)

export function saveSeededUrls(urls: SeededUrls): void {
  mkdirSync(dirname(SEED_FILE), { recursive: true })
  writeFileSync(SEED_FILE, JSON.stringify(urls, null, 2))
}

export function loadSeededUrls(): SeededUrls {
  return JSON.parse(readFileSync(SEED_FILE, 'utf8')) as SeededUrls
}
