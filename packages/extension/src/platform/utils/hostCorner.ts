/**
 * The host's file box rounds its corners without clipping its content, so whatever closes the
 * box, the host's code or the panel, covers them with square ones. Clips the nearest rounded
 * box around the panel, up to `outermost`, to its corners. Returns the undo.
 */
export function clipHostFrameCorners(panel: HTMLElement, outermost: HTMLElement): () => void {
  for (let box = panel.parentElement; box; box = box.parentElement) {
    if ((parseFloat(getComputedStyle(box).borderBottomLeftRadius) || 0) > 0) {
      const frame = box
      const previousOverflow = frame.style.overflow
      frame.style.overflow = 'clip'
      return () => {
        frame.style.overflow = previousOverflow
      }
    }
    if (box === outermost) {
      break
    }
  }
  return () => {}
}
