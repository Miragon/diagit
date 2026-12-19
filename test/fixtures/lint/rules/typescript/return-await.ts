export const load = async (read: () => Promise<string>): Promise<string> => {
  try {
    return read()
  } catch {
    return ''
  }
}
