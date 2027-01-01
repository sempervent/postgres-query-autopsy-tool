import { describe, expect, it } from 'vitest'
import { rankedFindingsPanelH2Text, rankedFindingsPanelHeadingMode } from './analyzeRankedSurfacePresentation'

describe('rankedFindingsPanelHeadingMode', () => {
  it('uses full write-ups when depth layout or pivot is active', () => {
    expect(rankedFindingsPanelHeadingMode({ rankedDepthLayout: true, graphPivotFindingId: null })).toBe('fullWriteups')
    expect(rankedFindingsPanelHeadingMode({ rankedDepthLayout: false, graphPivotFindingId: 'f1' })).toBe('fullWriteups')
  })

  it('uses findings list title when browsing ranked without investigation depth', () => {
    expect(rankedFindingsPanelHeadingMode({ rankedDepthLayout: false, graphPivotFindingId: null })).toBe('findings')
  })
})

describe('rankedFindingsPanelH2Text', () => {
  it('maps mode to visible heading', () => {
    expect(rankedFindingsPanelH2Text({ rankedDepthLayout: false, graphPivotFindingId: null })).toBe('Findings')
    expect(rankedFindingsPanelH2Text({ rankedDepthLayout: true, graphPivotFindingId: null })).toBe('Full write-ups')
    expect(rankedFindingsPanelH2Text({ rankedDepthLayout: false, graphPivotFindingId: 'x' })).toBe('Full write-ups')
  })
})
