import { describe, expect, it } from 'vitest'
import { shouldShowAnalyzeLiveThreadReturn } from './analyzeLiveThreadReturnPresentation'

describe('shouldShowAnalyzeLiveThreadReturn', () => {
  it('is false without a selected node', () => {
    expect(shouldShowAnalyzeLiveThreadReturn({ selectedNodeId: null, userGraphInvestigationActive: true })).toBe(false)
  })

  it('is false when investigation is idle (default root)', () => {
    expect(shouldShowAnalyzeLiveThreadReturn({ selectedNodeId: 'n1', userGraphInvestigationActive: false })).toBe(false)
  })

  it('is true for intentional investigation with a node (graph or text tree)', () => {
    expect(shouldShowAnalyzeLiveThreadReturn({ selectedNodeId: 'n1', userGraphInvestigationActive: true })).toBe(true)
  })
})
