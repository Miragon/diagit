export interface FitCanvas {
  resized(): void
  zoom(level?: number | string): number
  viewbox(box?: ViewboxBox): Viewbox
}

interface ViewboxBox {
  x: number
  y: number
  width: number
  height: number
}

interface Viewbox extends ViewboxBox {
  scale: number
  inner: ViewboxBox
  outer: { width: number; height: number }
}

const NEVER_ENLARGE_PAST = 1

interface Size {
  width: number
  height: number
}

export function fitWithPadding(canvas: FitCanvas, pad = 48): void {
  canvas.resized()
  const viewbox = canvas.viewbox()
  const content = viewbox?.inner
  const viewport = viewbox?.outer
  if (!hasArea(content) || !hasArea(viewport)) {
    return
  }

  const scale = fittingScale(content, viewport, pad)
  const containerIsMeasurable = Number.isFinite(scale) && scale > 0
  if (!containerIsMeasurable) {
    return
  }

  const width = viewport.width / scale
  const height = viewport.height / scale
  const x = content.x + content.width / 2 - width / 2
  const y = content.y + content.height / 2 - height / 2
  if (![x, y, width, height].every(Number.isFinite)) {
    return
  }
  canvas.viewbox({ x, y, width, height })
}

function hasArea<T extends Size>(size: T | undefined): size is T {
  return Boolean(size?.width && size.height)
}

// The scale that fits the content with `pad` around it, or without padding when the padding
// alone would fill the viewport.
function fittingScale(content: Size, viewport: Size, pad: number): number {
  const scaleWithPadding = (padding: number) =>
    Math.min(
      NEVER_ENLARGE_PAST,
      (viewport.width - padding * 2) / content.width,
      (viewport.height - padding * 2) / content.height,
    )
  const scale = scaleWithPadding(pad)
  return scale <= 0 ? scaleWithPadding(0) : scale
}
