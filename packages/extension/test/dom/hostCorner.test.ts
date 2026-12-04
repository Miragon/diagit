import { afterEach, describe, expect, it } from 'vitest'
import { fitIntoHostCorners } from '../../src/platform/utils/hostCorner'

afterEach(() => {
  document.body.innerHTML = ''
})

function panelIn(fileBoxStyle: string): { panel: HTMLElement; fileBox: HTMLElement } {
  document.body.innerHTML = `<div id="file" style="${fileBoxStyle}"><div><span id="panel"></span></div></div>`
  return {
    panel: document.getElementById('panel')!,
    fileBox: document.getElementById('file')!,
  }
}

describe('fitIntoHostCorners', () => {
  it('gives the panel the inner radius of the rounded file box around it', () => {
    const { panel, fileBox } = panelIn('border: 1px solid; border-radius: 6px')

    fitIntoHostCorners(panel, fileBox)

    expect(panel.style.getPropertyValue('--diagit-host-corner')).toBe('5px')
  })

  it('leaves the panel square when no box up to the file root is rounded', () => {
    document.body.style.borderRadius = '8px'
    const { panel, fileBox } = panelIn('border: 1px solid')

    fitIntoHostCorners(panel, fileBox)

    expect(panel.style.getPropertyValue('--diagit-host-corner')).toBe('')
    document.body.style.borderRadius = ''
  })
})
