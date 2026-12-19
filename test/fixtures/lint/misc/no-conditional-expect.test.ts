import { expect, it } from 'vitest'

it('asserts only when it throws', () => {
  try {
    JSON.parse('{')
  } catch (error) {
    expect(error).toBeInstanceOf(SyntaxError)
  }
})
