import { describe, expect, it } from 'vitest'
import { orderedFindingsForRailTopPreview } from './analyzeGuideRailPresentation'
import type { AnalysisFinding } from '../api/types'

function F(id: string): AnalysisFinding {
  return {
    findingId: id,
    ruleId: 'r',
    category: 0,
    title: id,
    summary: 's',
    explanation: 'e',
    suggestion: 'sg',
    severity: 2,
    confidence: 1,
    nodeIds: ['n'],
    evidence: {},
  }
}

describe('orderedFindingsForRailTopPreview', () => {
  it('returns first N filtered when no chosen override', () => {
    const list = [F('a'), F('b'), F('c')]
    expect(orderedFindingsForRailTopPreview(list, 'b', false)).toEqual([F('a'), F('b'), F('c')])
  })

  it('puts active finding first when chosen overrides strongest', () => {
    const list = [F('a'), F('b'), F('c')]
    expect(orderedFindingsForRailTopPreview(list, 'b', true).map((f) => f.findingId)).toEqual(['b', 'a', 'c'])
  })

  it('falls back to slice when active id not in filtered list', () => {
    const list = [F('a'), F('b')]
    expect(orderedFindingsForRailTopPreview(list, 'ghost', true)).toEqual([F('a'), F('b')])
  })
})
