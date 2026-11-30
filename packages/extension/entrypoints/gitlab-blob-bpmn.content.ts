import { defineContentScript } from 'wxt/utils/define-content-script'
import { gitlabHost } from '../src/git-hosts/hosts'
import { BlobViewerScript } from '../src/views/blob-viewer/BlobViewerScript'
import { bpmnNotations } from '../src/views/blob-viewer/utils/bpmnNotations'

export default defineContentScript({
  registration: 'runtime',
  cssInjectionMode: 'manual',
  main(ctx) {
    new BlobViewerScript(gitlabHost, 'bpmn', bpmnNotations()).start(ctx)
  },
})
