export const drop = (node: Element): void => {
  node.parentNode?.removeChild(node)
}
