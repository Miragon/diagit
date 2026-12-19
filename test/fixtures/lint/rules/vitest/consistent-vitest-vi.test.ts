import { expect, it, vitest } from 'vitest'

it('mocks', () => {
  const notify = vitest.fn<() => void>()
  notify()
  expect(notify).toHaveBeenCalled()
})
