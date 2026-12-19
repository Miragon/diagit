/** The value of `work`, or `fallback` when it fails. */
export async function settledOr<T>(work: Promise<T>, fallback: T): Promise<T> {
  try {
    return await work
  } catch {
    return fallback
  }
}

/** Waits for `work` and logs a failure instead of leaving it unhandled. */
export async function logFailure(work: Promise<unknown>, what: string): Promise<void> {
  try {
    await work
  } catch (err) {
    console.error(`[diagit] ${what}`, err)
  }
}
