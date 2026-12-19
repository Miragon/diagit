export const label = (a: boolean, b: boolean): string => {
  let result = ''
  if (a) {
    result = 'a'
  } else {
    if (b) {
      result = 'b'
    }
  }
  return result
}
