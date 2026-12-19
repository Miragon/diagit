import { expect, it, vi } from 'vitest'

it('calls an untyped mock', () => {
  const notify = vi.fn()
  notify()
  expect(notify).toHaveBeenCalled()
})
