/** The inner bottom radius of the host's box around a panel, in px. */
const HOST_CORNER_PROPERTY = '--diagit-host-corner'

/**
 * The host's file box rounds its corners without clipping its content, so a panel that closes
 * the box would cover them with square ones. Gives the panel the inner radius of the nearest
 * rounded box around it, up to `outermost`, to round its own bottom with.
 */
export function fitIntoHostCorners(panel: HTMLElement, outermost: HTMLElement): void {
  for (let box = panel.parentElement; box; box = box.parentElement) {
    const style = getComputedStyle(box)
    const outerRadius = parseFloat(style.borderBottomLeftRadius) || 0
    if (outerRadius > 0) {
      const innerRadius = Math.max(0, outerRadius - (parseFloat(style.borderBottomWidth) || 0))
      panel.style.setProperty(HOST_CORNER_PROPERTY, `${innerRadius}px`)
      return
    }
    if (box === outermost) {
      return
    }
  }
}
