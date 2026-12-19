import { expect } from '@wdio/globals'

describe('an e2e spec', () => {
  it('branches inside the test', async () => {
    const value = Math.random()
    await expect(value > 0.5 ? 1 : 2).toBeGreaterThan(0)
  })
})
