import { settledOr } from '../../src/platform/utils/settled'

export class SerialLocks {
  private queue: Promise<unknown> = Promise.resolve()

  request<T>(_name: string, work: () => Promise<T>): Promise<T> {
    const result = this.after(this.queue, work)
    this.queue = settledOr(result, undefined)
    return result
  }

  private async after<T>(previous: Promise<unknown>, work: () => Promise<T>): Promise<T> {
    await previous
    return work()
  }
}
