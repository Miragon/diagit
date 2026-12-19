export const parse = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch (_error) {
    return null
  }
}
