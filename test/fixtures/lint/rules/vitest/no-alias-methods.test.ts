import { expect, it, vi } from 'vitest'

it('calls', () => {
  const notify = vi.fn<() => void>()
  notify()
  expect(notify).toBeCalled()
})
