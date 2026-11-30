import { defineContentScript } from 'wxt/utils/define-content-script'
import { githubHost } from '../src/git-hosts/hosts'
import { BlobViewerScript } from '../src/views/blob-viewer/BlobViewerScript'
import { bpmnNotations } from '../src/views/blob-viewer/utils/bpmnNotations'

export default defineContentScript({
  registration: 'runtime',
  cssInjectionMode: 'manual',
  main(ctx) {
    new BlobViewerScript(githubHost, 'bpmn', bpmnNotations()).start(ctx)
  },
})
