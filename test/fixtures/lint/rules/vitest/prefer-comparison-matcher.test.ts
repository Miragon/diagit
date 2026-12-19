import { expect, it } from 'vitest'

it('compares', () => {
  const size = [1, 2].length
  expect(size > 1).toBe(true)
})
