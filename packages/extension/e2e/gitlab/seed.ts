import { gitlabConfig } from './config'
import { FlowsProject } from './FlowsProject'
import { GitlabApi } from './GitlabApi'
import { GitlabContainer } from './GitlabContainer'
import { saveSeededUrls } from './SeededUrls'

const token = new GitlabContainer().createRootApiToken()
const urls = await new FlowsProject(new GitlabApi(gitlabConfig.url, token)).seed()
saveSeededUrls(urls)
console.log('Seeded', urls)
