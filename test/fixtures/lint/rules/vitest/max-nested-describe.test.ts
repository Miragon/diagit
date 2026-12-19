import { describe, expect, it } from 'vitest'

describe('1', () => {
  describe('2', () => {
    describe('3', () => {
      describe('4', () => {
        describe('5', () => {
          describe('6', () => {
            it('runs', () => {
              expect(1).toBe(1)
            })
          })
        })
      })
    })
  })
})
