import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { GitlabApi } from './GitlabApi'
import type { SeededUrls } from './SeededUrls'

const FIXTURES = resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures')
const DIFF_REFS_TIMEOUT_MS = 60_000
const DIFF_REFS_POLL_MS = 1_000

interface Project {
  id: number
  path_with_namespace: string
}

interface Commit {
  id: string
}

interface MergeRequest {
  iid: number
  diff_refs: object | null
}

function fixture(name: string): string {
  return readFileSync(resolve(FIXTURES, name), 'utf8')
}

function sleep(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms))
}

export class FlowsProject {
  constructor(private readonly api: GitlabApi) {}

  async seed(): Promise<SeededUrls> {
    const project = await this.api.post<Project>('/projects', {
      name: 'flows',
      visibility: 'private',
      initialize_with_readme: true,
    })

    await this.commit(project, 'main', 'create the process', [
      {
        action: 'create',
        file_path: 'process.bpmn',
        content: fixture('collapsed-subprocess-before.bpmn'),
      },
      { action: 'create', file_path: 'decision.dmn', content: fixture('sample.dmn') },
    ])
    await this.api.post(`/projects/${project.id}/repository/branches`, {
      branch: 'change-process',
      ref: 'main',
    })
    const change = await this.commit(project, 'change-process', 'update the process', [
      {
        action: 'update',
        file_path: 'process.bpmn',
        content: fixture('collapsed-subprocess-after.bpmn'),
      },
    ])
    const mergeRequest = await this.api.post<MergeRequest>(
      `/projects/${project.id}/merge_requests`,
      {
        source_branch: 'change-process',
        target_branch: 'main',
        title: 'Change the process',
      },
    )
    await this.waitForDiffRefs(project, mergeRequest)

    const projectPage = `/${project.path_with_namespace}`
    return {
      blob: `${projectPage}/-/blob/main/process.bpmn`,
      mergeRequestDiffs: `${projectPage}/-/merge_requests/${mergeRequest.iid}/diffs`,
      commit: `${projectPage}/-/commit/${change.id}`,
    }
  }

  private commit(
    project: Project,
    branch: string,
    message: string,
    actions: object[],
  ): Promise<Commit> {
    return this.api.post<Commit>(`/projects/${project.id}/repository/commits`, {
      branch,
      commit_message: message,
      actions,
    })
  }

  private async waitForDiffRefs(project: Project, mergeRequest: MergeRequest): Promise<void> {
    const deadline = Date.now() + DIFF_REFS_TIMEOUT_MS
    while (Date.now() < deadline) {
      const current = await this.api.get<MergeRequest>(
        `/projects/${project.id}/merge_requests/${mergeRequest.iid}`,
      )
      if (current.diff_refs) {
        return
      }
      await sleep(DIFF_REFS_POLL_MS)
    }
    throw new Error(
      `Merge request !${mergeRequest.iid} has no diff_refs after ${DIFF_REFS_TIMEOUT_MS}ms`,
    )
  }
}
