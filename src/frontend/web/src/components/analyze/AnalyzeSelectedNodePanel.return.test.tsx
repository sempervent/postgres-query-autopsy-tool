import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { AnalyzedPlanNode, PlanAnalysisResult } from '../../api/types'
import { AnalyzeSelectedNodePanel } from './AnalyzeSelectedNodePanel'

afterEach(() => cleanup())

const copyMock = { copy: vi.fn().mockResolvedValue(undefined), status: null as string | null }

function minimalPanelAnalysis(selected: AnalyzedPlanNode): PlanAnalysisResult {
  return {
    analysisId: 'test-a',
    rootNodeId: selected.nodeId,
    queryText: null,
    artifactAccess: null,
    planStory: null,
    planInputNormalization: null,
    nodes: [selected],
    findings: [],
    narrative: {
      whatHappened: '',
      whereTimeWent: '',
      whatLikelyMatters: '',
      whatProbablyDoesNotMatter: '',
    },
    summary: {
      totalNodeCount: 1,
      maxDepth: 0,
      hasActualTiming: false,
      hasBuffers: false,
      plannerCosts: 'unknown',
      rootInclusiveActualTimeMs: null,
      topExclusiveTimeHotspotNodeIds: [],
      topInclusiveTimeHotspotNodeIds: [],
      topSharedReadHotspotNodeIds: [],
      severeFindingsCount: 0,
      warnings: [],
    },
    indexOverview: null,
    indexInsights: [],
    optimizationSuggestions: [],
    explainMetadata: null,
  } as unknown as PlanAnalysisResult
}

describe('AnalyzeSelectedNodePanel return path', () => {
  it('Phase 155: shows Live thread return when graph-primary workspace and handler provided', () => {
    const back = vi.fn()
    const selected = {
      nodeId: 'n1',
      parentNodeId: null,
      childNodeIds: [],
      node: { nodeType: 'Seq Scan' },
      metrics: {},
    } as AnalyzedPlanNode
    const analysis = minimalPanelAnalysis(selected)
    render(
      <AnalyzeSelectedNodePanel
        analysis={analysis}
        selectedNode={selected}
        selectedNodeId="n1"
        byId={new Map([['n1', selected]])}
        findingsForSelectedNode={[]}
        relatedOptimizationForSelectedNode={null}
        appConfig={null}
        locationPathname="/"
        copyNode={copyMock as never}
        copyShareLink={copyMock as never}
        nodeLabel={(n) => String(n.node.nodeType ?? n.nodeId)}
        localEvidencePrimaryInWorkspace
        onReturnToPlanIssueBand={back}
      />,
    )
    const surface = screen.getByLabelText('Operator readout for live thread')
    expect(surface).toHaveClass('pqat-panel--lowerDepth')
    expect(surface).toHaveAttribute('data-pqat-panel-depth', 'lower')
    expect(screen.getByLabelText('Selected node readout')).toHaveClass('pqat-readoutShell--lowerDepth')
    fireEvent.click(screen.getByTestId('analyze-selected-return-live-thread'))
    expect(back).toHaveBeenCalledTimes(1)
  })

  it('Phase 155: hides return when graph-primary layout is off even if handler exists', () => {
    const back = vi.fn()
    const selected = {
      nodeId: 'n1',
      parentNodeId: null,
      childNodeIds: [],
      node: { nodeType: 'Seq Scan' },
      metrics: {},
    } as AnalyzedPlanNode
    const analysis = minimalPanelAnalysis(selected)
    render(
      <AnalyzeSelectedNodePanel
        analysis={analysis}
        selectedNode={selected}
        selectedNodeId="n1"
        byId={new Map([['n1', selected]])}
        findingsForSelectedNode={[]}
        relatedOptimizationForSelectedNode={null}
        appConfig={null}
        locationPathname="/"
        copyNode={copyMock as never}
        copyShareLink={copyMock as never}
        nodeLabel={(n) => String(n.node.nodeType ?? n.nodeId)}
        localEvidencePrimaryInWorkspace={false}
        onReturnToPlanIssueBand={back}
      />,
    )
    expect(screen.queryByTestId('analyze-selected-return-live-thread')).toBeNull()
  })
})
