import { browser } from 'wxt/browser'
import { localWebExtAlertHtml } from 'webext-alert'
import addPermissionToggle from 'webext-permission-toggle'
import type { HostRegistry } from '../git-hosts/HostRegistry'
import { hostRegistry } from '../git-hosts/hosts'
import { HostAccess } from '../git-hosts/self-hosted/HostAccess'
import type {
  BackgroundRequest,
  FetchTextResponse,
  OpenOptionsRequest,
} from '../platform/messaging/messages'
import { originToPattern } from '../platform/utils/origin'
import { WebOrigin } from '../platform/WebOrigin'
import { FetchProxy } from './FetchProxy'
import { FetchScope } from './FetchScope'
import { TrustedSender, type MessageSender, type SenderPage } from './TrustedSender'
import { ViewScriptInjector } from './ViewScriptInjector'
import { logFailure, settledOr } from '../platform/utils/settled'

const ENABLE_ON_DOMAIN_TITLE = 'Enable Diagit on this domain'
const KEEP_CHANNEL_OPEN_FOR_ASYNC_RESPONSE = true
const HANDLED_REQUESTS = new Set<unknown>([
  'fetchText',
  'injectViewScript',
  'openOptions',
  'openViewer',
  'openDiffViewer',
])

interface Tab {
  id?: number
  url?: string
}

export class BackgroundWorker {
  static create(): BackgroundWorker {
    return new BackgroundWorker(
      HostAccess.forHosts(hostRegistry),
      hostRegistry,
      new FetchProxy(hostRegistry.authPolicies(), new FetchScope(hostRegistry.fetchRules())),
      new ViewScriptInjector(hostRegistry.allViewScripts()),
      new TrustedSender(browser.runtime.id),
      import.meta.env.FIREFOX,
    )
  }

  constructor(
    private readonly access: HostAccess,
    private readonly hosts: HostRegistry,
    private readonly fetchProxy: FetchProxy,
    private readonly injector: ViewScriptInjector,
    private readonly senders: TrustedSender,
    private readonly browserReinjectsOnUpdate: boolean,
  ) {}

  start(): void {
    void logFailure(this.access.restoreOnStartup(), 'host registration failed')
    localWebExtAlertHtml(browser.runtime.getURL('/alert.html'))
    addPermissionToggle({ title: ENABLE_ON_DOMAIN_TITLE })
    browser.action?.onClicked.addListener((tab) => void this.onToolbarClick(tab))
    browser.permissions.onAdded.addListener((perms) => void this.access.grant(perms.origins ?? []))
    browser.permissions.onRemoved.addListener(
      (perms) => void this.access.revoke(perms.origins ?? []),
    )
    browser.runtime.onInstalled.addListener(({ reason }) => {
      if (reason !== 'update' || this.browserReinjectsOnUpdate) {
        return
      }
      void logFailure(this.restoreViewsInOpenTabs(), 'could not restore views in open tabs')
    })
    browser.runtime.onMessage.addListener((message: BackgroundRequest, sender, sendResponse) =>
      this.handle(message, sender, sendResponse),
    )
  }

  private handle(
    message: BackgroundRequest,
    sender: MessageSender,
    sendResponse: (response: unknown) => void,
  ): boolean {
    if (!HANDLED_REQUESTS.has(message?.type)) {
      return false
    }
    void this.answer(message, sender, sendResponse)
    return KEEP_CHANNEL_OPEN_FOR_ASYNC_RESPONSE
  }

  private async answer(
    message: BackgroundRequest,
    sender: MessageSender,
    sendResponse: (response: unknown) => void,
  ): Promise<void> {
    let response: FetchTextResponse | boolean
    try {
      response = await this.respond(message, sender)
    } catch (err) {
      console.error('[diagit] could not answer a request from a page', err)
      sendResponse(undefined)
      return
    }
    sendResponse(response)
  }

  private async respond(
    message: BackgroundRequest,
    sender: MessageSender,
  ): Promise<FetchTextResponse | boolean> {
    if (message.type === 'openOptions') {
      if (!this.senders.isOwn(sender)) {
        return this.refuse(message)
      }
      await this.openOptionsPage()
      return true
    }
    const page = this.senders.pageOf(sender)
    return page ? this.serve(message, page) : this.refuse(message)
  }

  private serve(
    message: Exclude<BackgroundRequest, OpenOptionsRequest>,
    page: SenderPage,
  ): Promise<FetchTextResponse | boolean> {
    switch (message.type) {
      case 'fetchText':
        return this.fetchProxy.fetchText(message.url, page.origin)
      case 'injectViewScript':
        return this.injector.inject(page.tabId, message.script)
      case 'openViewer':
        return this.openViewer(message.url, { src: message.url }, page)
      case 'openDiffViewer':
        return this.openDiffViewer(message.pageUrl, message.path, page)
    }
  }

  private async refuse(message: BackgroundRequest): Promise<FetchTextResponse | boolean> {
    if (message.type === 'fetchText') {
      return { ok: false, error: `Refused to fetch ${message.url} for an untrusted sender` }
    }
    return false
  }

  private async restoreViewsInOpenTabs(): Promise<void> {
    const tabIds = await this.access.openTabIds(this.hosts.publicMatchPatterns())
    await Promise.all(tabIds.map((tabId) => this.injector.injectRouter(tabId)))
  }

  private async onToolbarClick(tab: Tab): Promise<void> {
    if (!tab.url || !this.hosts.isSupportedUrl(tab.url)) {
      await this.openOptionsPage()
      return
    }
    const origins = [originToPattern(new URL(tab.url).origin)]
    const allowedBeforeClick = settledOr(browser.permissions.contains({ origins }), false)
    const requestWithinUserGesture = settledOr(browser.permissions.request({ origins }), false)
    if (await allowedBeforeClick) {
      await this.openOptionsPage()
    }
    await requestWithinUserGesture
  }

  private async openViewer(
    url: string,
    params: Record<string, string>,
    page: SenderPage,
  ): Promise<boolean> {
    if (page.incognito || !page.origin.equals(WebOrigin.of(url))) {
      return false
    }
    const viewer = `${browser.runtime.getURL('/viewer.html')}?${new URLSearchParams(params)}`
    await browser.tabs.create({ url: viewer })
    return true
  }

  private async openDiffViewer(pageUrl: string, path: unknown, page: SenderPage): Promise<boolean> {
    if (typeof path !== 'string' || !path) {
      return false
    }
    return this.openViewer(pageUrl, { page: pageUrl, path }, page)
  }

  private async openOptionsPage(): Promise<void> {
    await browser.runtime.openOptionsPage().catch(() => undefined)
  }
}
