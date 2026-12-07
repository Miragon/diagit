function requiredEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is not set. Run through e2e/gitlab/run.sh, which sources env.sh.`)
  }
  return value
}

export const gitlabConfig = {
  url: requiredEnv('GITLAB_URL'),
  rootUser: 'root',
  rootPassword: requiredEnv('GITLAB_ROOT_PASSWORD'),
  containerEngine: requiredEnv('CONTAINER_ENGINE'),
  containerName: requiredEnv('GITLAB_CONTAINER_NAME'),
}
