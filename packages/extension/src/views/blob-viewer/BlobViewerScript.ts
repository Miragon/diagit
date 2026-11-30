import type { ContentScriptContext } from 'wxt/utils/content-script-context'
import type { BlobPage } from '../../git-hosts/BlobPage'
import type { GitHost } from '../../git-hosts/GitHost'
import { reportContextOn } from '../../git-hosts/utils/reportContextOn'
import type { Notation } from '../../notations/Notation'
import type { BlobScriptGroup } from '../../notations/NotationDescriptor'
import { NotationRegistry } from '../../notations/NotationRegistry'
import { ExtensionEnvironment } from '../../platform/ExtensionEnvironment'
import { HostPage } from '../../platform/page/HostPage'
import { BlobViewerController } from './BlobViewerController'

interface BlobHost extends GitHost {
  readonly blobPage: BlobPage
}

export class BlobViewerScript {
  constructor(
    private readonly host: BlobHost,
    private readonly group: BlobScriptGroup,
    private readonly notations: readonly Notation[],
  ) {
    const misplaced = notations.find((notation) => notation.descriptor.scriptGroup !== group)
    if (misplaced) {
      throw new Error(`${misplaced.descriptor.id} does not belong to the script group ${group}`)
    }
  }

  start(ctx: ContentScriptContext): void {
    const reportContext = reportContextOn(
      this.host,
      location,
      'file page',
      ExtensionEnvironment.current(),
    )
    new BlobViewerController(
      new HostPage(ctx),
      this.host.blobPage,
      reportContext,
      new NotationRegistry(this.notations),
    ).start()
  }
}
