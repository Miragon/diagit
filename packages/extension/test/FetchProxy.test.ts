import { afterEach, describe, expect, it, vi } from 'vitest'
import { FetchProxy } from '../src/background/FetchProxy'
import { FetchScope } from '../src/background/FetchScope'
import { hostRegistry } from '../src/git-hosts/hosts'
import { WebOrigin } from '../src/platform/WebOrigin'
import type { AuthPolicy } from '../src/git-hosts/GitHost'

const tokenForApi: AuthPolicy = {
  headersFor: async (url) =>
    url.startsWith('https://api.github.com') ? { Authorization: 'Bearer t' } : undefined,
  headersAfterUnauthorized: async (url) =>
    url.startsWith('https://api.github.com') ? { Authorization: 'Bearer renewed' } : undefined,
}

const githubPage = WebOrigin.known('https://github.com')
const gitlabPage = WebOrigin.known('https://gitlab.com')

function textResponse(
  url: string,
  text: string,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return {
    ok: status < 400,
    status,
    url,
    headers: new Headers(headers),
    text: async () => text,
  } as unknown as Response
}

function opaqueRedirect(url: string): Response {
  return {
    type: 'opaqueredirect',
    ok: false,
    status: 0,
    url,
    text: vi.fn<Response['text']>(),
  } as unknown as Response
}

function proxyWith(fetch: typeof globalThis.fetch, policies: AuthPolicy[] = []): FetchProxy {
  return new FetchProxy(policies, new FetchScope(hostRegistry.fetchRules()), fetch)
}

describe('FetchProxy', () => {
  it('sends cookies and the auth headers of the policy that claims the url', async () => {
    const url = 'https://api.github.com/x'
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(textResponse(url, '<xml/>'))

    const response = await proxyWith(fetch, [tokenForApi]).fetchText(url, githubPage)

    expect(response).toEqual({ ok: true, text: '<xml/>' })
    expect(fetch).toHaveBeenCalledWith(url, {
      credentials: 'include',
      headers: { Authorization: 'Bearer t' },
      redirect: 'manual',
    })
  })

  it('sends no auth header for a same-origin fetch', async () => {
    const url = 'https://github.com/o/r/raw/a.bpmn'
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(textResponse(url, ''))

    await proxyWith(fetch, [tokenForApi]).fetchText(url, githubPage)

    expect(fetch.mock.calls[0]![1]!.headers).toBeUndefined()
  })

  it('refuses urls outside the scope of the sender page without fetching', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>()

    expect(await proxyWith(fetch).fetchText('https://api.github.com/x', gitlabPage)).toEqual({
      ok: false,
      error: 'Refused to fetch https://api.github.com/x for this page',
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('refuses a redirect without following it', async () => {
    const url = 'https://gitlab.com/g/p/-/raw/main/a.bpmn'
    const redirect = opaqueRedirect(url)
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(redirect)

    expect(await proxyWith(fetch).fetchText(url, gitlabPage)).toEqual({
      ok: false,
      error: `Refused the redirect of ${url} for this page`,
    })
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0]![1]?.redirect).toBe('manual')
    expect(redirect.text).not.toHaveBeenCalled()
  })

  it('follows a github.com raw file to raw.githubusercontent.com', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(
        textResponse('https://raw.githubusercontent.com/o/r/main/a.bpmn?token=abc', '<xml/>'),
      )

    const response = await proxyWith(fetch).fetchText(
      'https://github.com/o/r/raw/main/a.bpmn',
      githubPage,
    )

    expect(response).toEqual({ ok: true, text: '<xml/>' })
    expect(fetch.mock.calls[0]![1]?.redirect).toBe('follow')
  })

  it('refuses the body of a followed redirect that ends on another origin', async () => {
    const url = 'https://github.com/o/r/raw/main/a.bpmn'
    const text = vi.fn<Response['text']>()
    const redirected = { ...textResponse('https://evil.example/x', ''), text }
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(redirected)

    expect(await proxyWith(fetch).fetchText(url, githubPage)).toEqual({
      ok: false,
      error: `Refused the redirect of ${url} for this page`,
    })
    expect(text).not.toHaveBeenCalled()
  })

  it('retries a 401 once with the renewed auth headers', async () => {
    const url = 'https://api.github.com/x'
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(textResponse(url, '', 401))
      .mockResolvedValueOnce(textResponse(url, '<xml/>'))

    const response = await proxyWith(fetch, [tokenForApi]).fetchText(url, githubPage)

    expect(response).toEqual({ ok: true, text: '<xml/>' })
    expect(fetch).toHaveBeenNthCalledWith(1, url, {
      credentials: 'include',
      headers: { Authorization: 'Bearer t' },
      redirect: 'manual',
    })
    expect(fetch).toHaveBeenNthCalledWith(2, url, {
      credentials: 'include',
      headers: { Authorization: 'Bearer renewed' },
      redirect: 'manual',
    })
  })

  it('reports the 401 when the renewed headers are rejected too', async () => {
    const url = 'https://api.github.com/x'
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(textResponse(url, '', 401))

    const response = await proxyWith(fetch, [tokenForApi]).fetchText(url, githubPage)

    expect(response).toMatchObject({ ok: false, status: 401 })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('does not retry a 401 for a request that carried no auth headers', async () => {
    const url = 'https://github.com/o/r/raw/main/a.bpmn'
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(textResponse(url, '', 401))

    await proxyWith(fetch, [tokenForApi]).fetchText(url, githubPage)

    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('reports HTTP failures with their status', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(textResponse('https://gitlab.com/a', '', 404))

    expect(await proxyWith(fetch).fetchText('https://gitlab.com/a', gitlabPage)).toEqual({
      ok: false,
      error: 'HTTP 404 for https://gitlab.com/a',
      status: 404,
    })
  })

  describe('rate limits', () => {
    const url = 'https://api.github.com/repos/o/r/pulls/1'
    const resetEpochSeconds = 1_800_000_000

    afterEach(() => {
      vi.useRealTimers()
    })

    async function failureWith(status: number, headers: Record<string, string>) {
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockResolvedValue(textResponse(url, '', status, headers))
      return proxyWith(fetch).fetchText(url, githubPage)
    }

    it('passes on when an exhausted GitHub rate limit resets', async () => {
      const response = await failureWith(403, {
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': String(resetEpochSeconds),
      })

      expect(response).toMatchObject({ status: 403, rateLimitResetsAt: resetEpochSeconds * 1000 })
    })

    it('passes on when an exhausted GitLab rate limit resets', async () => {
      const response = await failureWith(429, {
        'ratelimit-remaining': '0',
        'ratelimit-reset': String(resetEpochSeconds),
      })

      expect(response).toMatchObject({ status: 429, rateLimitResetsAt: resetEpochSeconds * 1000 })
    })

    it('prefers the wait of retry-after', async () => {
      vi.useFakeTimers({ now: 1_000_000 })

      const response = await failureWith(429, {
        'retry-after': '30',
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': String(resetEpochSeconds),
      })

      expect(response).toMatchObject({ rateLimitResetsAt: 1_030_000 })
    })

    it('passes on the wait of a secondary GitHub rate limit', async () => {
      vi.useFakeTimers({ now: 1_000_000 })

      const response = await failureWith(403, { 'retry-after': '60' })

      expect(response).toMatchObject({ status: 403, rateLimitResetsAt: 1_060_000 })
    })

    it('ignores a retry-after that is no number of seconds', async () => {
      const response = await failureWith(429, { 'retry-after': 'soon' })

      expect(response).toMatchObject({ status: 429 })
      expect(response).not.toHaveProperty('rateLimitResetsAt', expect.anything())
    })

    it('passes on no reset time for a failure that is no rate limit', async () => {
      const response = await failureWith(404, {
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': String(resetEpochSeconds),
      })

      expect(response).not.toHaveProperty('rateLimitResetsAt', expect.anything())
    })

    it('passes on no reset time while requests remain', async () => {
      const response = await failureWith(403, {
        'x-ratelimit-remaining': '12',
        'x-ratelimit-reset': String(resetEpochSeconds),
      })

      expect(response).not.toHaveProperty('rateLimitResetsAt', expect.anything())
    })
  })

  it('reports network failures', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>().mockRejectedValue(new Error('offline'))

    expect(await proxyWith(fetch).fetchText('https://gitlab.com/a', gitlabPage)).toEqual({
      ok: false,
      error: 'offline',
    })
  })
})
