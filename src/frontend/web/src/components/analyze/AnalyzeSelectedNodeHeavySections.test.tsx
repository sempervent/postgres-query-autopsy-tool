import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import type { AnalyzedPlanNode, PlanAnalysisResult } from '../../api/types'
import { AnalyzeSelectedNodeHeavySections } from './AnalyzeSelectedNodeHeavySections'

afterEach(() => cleanup())

describe('AnalyzeSelectedNodeHeavySections', () => {
  it('Phase 164: advanced sections use compact fold classes (no nested card stack)', () => {
    const selectedNode = {
      nodeId: 'n1',
      childNodeIds: [],
      node: { 'Node Type': 'Seq Scan' },
      metrics: {},
    } as unknown as AnalyzedPlanNode
    const analysis = {
      summary: { hasBuffers: false },
    } as unknown as PlanAnalysisResult
    const { container } = render(<AnalyzeSelectedNodeHeavySections analysis={analysis} selectedNode={selectedNode} />)
    expect(container.querySelectorAll('.pqat-selectedNodeHeavyFold').length).toBeGreaterThanOrEqual(3)
    expect(container.querySelector('.pqat-selectedNodeHeavyPre')).toBeTruthy()
  })
})
