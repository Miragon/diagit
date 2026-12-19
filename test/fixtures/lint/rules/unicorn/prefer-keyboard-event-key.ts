export const watch = (target: Window): void => {
  target.addEventListener('keydown', (event) => {
    if (event.keyCode === 13) {
      target.focus()
    }
  })
}
