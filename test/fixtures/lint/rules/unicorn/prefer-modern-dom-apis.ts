export const before = (parent: Element, node: Element, ref: Element): void => {
  parent.insertBefore(node, ref)
}
