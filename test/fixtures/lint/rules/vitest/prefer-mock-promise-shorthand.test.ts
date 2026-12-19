import { expect, it, vi } from 'vitest'

it('mocks', async () => {
  const load = vi.fn<() => Promise<number>>().mockImplementation(() => Promise.resolve(1))
  expect(await load()).toBe(1)
})
