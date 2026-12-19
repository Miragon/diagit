export const run = (steps: Array<() => void>): void => {
  steps.forEach((step) => step())
}
