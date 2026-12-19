const ONE_SCREEN_AROUND_THE_VIEWPORT = '100% 0px'

/** Runs a task once, when an element comes within one screen of the viewport. */
export class NearViewport {
  private observer: IntersectionObserver | null = null

  constructor(private readonly element: Element) {}

  once(task: () => void): void {
    this.observer = new IntersectionObserver(
      (entries, observer) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          return
        }
        observer.disconnect()
        task()
      },
      { rootMargin: ONE_SCREEN_AROUND_THE_VIEWPORT },
    )
    this.observer.observe(this.element)
  }

  stop(): void {
    this.observer?.disconnect()
    this.observer = null
  }
}
