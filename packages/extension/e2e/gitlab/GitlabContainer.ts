import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { gitlabConfig } from './config'

const TOKEN_LENGTH = 20

export class GitlabContainer {
  createRootApiToken(): string {
    const token = randomBytes(TOKEN_LENGTH / 2).toString('hex')
    const ruby = [
      "t = User.find_by_username('root').personal_access_tokens.create(scopes: ['api'], name: 'diagit-e2e', expires_at: 1.day.from_now)",
      `t.set_token('${token}')`,
      't.save!',
    ].join(';')
    execFileSync(
      gitlabConfig.containerEngine,
      ['exec', gitlabConfig.containerName, 'gitlab-rails', 'runner', ruby],
      { stdio: 'inherit' },
    )
    return token
  }
}
