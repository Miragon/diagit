import { defineContentScript } from 'wxt/utils/define-content-script'
import { githubHost } from '../src/git-hosts/hosts'
import { BlobViewerScript } from '../src/views/blob-viewer/BlobViewerScript'
import { excalidrawNotations } from '../src/views/blob-viewer/utils/excalidrawNotations'

export default defineContentScript({
  registration: 'runtime',
  cssInjectionMode: 'manual',
  main(ctx) {
    new BlobViewerScript(githubHost, 'excalidraw', excalidrawNotations()).start(ctx)
  },
})
