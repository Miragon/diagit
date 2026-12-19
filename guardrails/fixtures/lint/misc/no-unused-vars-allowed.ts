export class UnusedOnPurpose {
  run(_ignored: number): number {
    const [_first, second] = [1, 2]
    return second
  }
}
