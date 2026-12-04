import { afterEach, describe, expect, it } from 'vitest'
import { clipHostFrameCorners } from '../../src/platform/utils/hostCorner'

afterEach(() => {
  document.body.innerHTML = ''
  document.body.style.borderRadius = ''
})

function panelIn(fileBoxStyle: string): { panel: HTMLElement; fileBox: HTMLElement } {
  document.body.innerHTML = `<div id="file" style="${fileBoxStyle}"><div><span id="panel"></span></div></div>`
  return {
    panel: document.getElementById('panel')!,
    fileBox: document.getElementById('file')!,
  }
}

describe('clipHostFrameCorners', () => {
  it('clips the rounded file box around the panel until undone', () => {
    const { panel, fileBox } = panelIn('border: 1px solid; border-radius: 6px; overflow: visible')

    const unclip = clipHostFrameCorners(panel, fileBox)
    expect(fileBox.style.overflow).toBe('clip')

    unclip()
    expect(fileBox.style.overflow).toBe('visible')
  })

  it('clips nothing when no box up to the file root is rounded', () => {
    document.body.style.borderRadius = '8px'
    const { panel, fileBox } = panelIn('border: 1px solid')

    clipHostFrameCorners(panel, fileBox)

    expect(fileBox.style.overflow).toBe('')
    expect(document.body.style.overflow).toBe('')
  })
})
