type Side = 'old' | 'new'

export const label = (side: Side): string => {
  switch (side) {
    case 'old':
      return 'Before'
  }
  return ''
}
