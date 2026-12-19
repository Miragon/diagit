export class Counter {
  private start = 1

  next(): number {
    return this.start + 1
  }
}
