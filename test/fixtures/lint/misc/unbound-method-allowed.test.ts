import { expect, it, vi } from 'vitest'

class Api {
  call(): number {
    return 1
  }
}

it('checks a spied method', () => {
  const api = new Api()
  vi.spyOn(api, 'call')
  api.call()
  expect(api.call).toHaveBeenCalled()
})
