export class Clicker {
  watch(button: HTMLButtonElement): void {
    button.addEventListener('click', async () => {
      await Promise.resolve()
    })
  }
}
