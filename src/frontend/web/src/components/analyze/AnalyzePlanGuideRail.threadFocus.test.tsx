import { describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { AnalyzePlanGuideRail, type AnalyzePlanGuideTriageEcho } from './AnalyzePlanGuideRail'
import type { PlanAnalysisResult } from '../../api/types'
import { useCopyFeedback } from '../../presentation/useCopyFeedback'

describe('AnalyzePlanGuideRail Phase 159 thread focus', () => {
  it('folds triage echo in a closed details when foldTriageEcho is true (non-digest layout)', () => {
    const analysis = {
      analysisId: 'a',
      rootNodeId: 'r',
      queryText: null,
      nodes: [],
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

    const triageEcho: AnalyzePlanGuideTriageEcho = {
      scanLabels: [],
      primaryFindingId: 'f1',
      triagePrimaryRoute: 'finding',
    }

    const copyHotspot = { copy: () => Promise.resolve(), status: null as string | null }

    render(
      <AnalyzePlanGuideRail
        analysis={analysis}
        guideSectionOrder={[]}
        byId={new Map()}
        selectedNode={null}
        selectedNodeId="n1"
        findingsForSelectedNode={[]}
        filteredFindings={[]}
        sortedOptimizationSuggestions={[]}
        jumpToNodeId={() => {}}
        copyHotspot={copyHotspot as ReturnType<typeof useCopyFeedback>}
        nodeLabel={() => 'op'}
        railLayout="stacked"
        triageEcho={triageEcho}
        onScrollToPrimaryFinding={() => {}}
        foldTriageEcho
      />,
    )

    const fold = screen.getByTestId('analyze-rail-triage-echo-fold-active')
    expect(fold).toBeInTheDocument()
    expect(fold.tagName).toBe('DETAILS')
    expect(fold).not.toHaveAttribute('open')

    cleanup()
  })

  it('Phase 165: exposes rail thread stage hook when railThreadStage is true', () => {
    const analysis = {
      analysisId: 'a',
      rootNodeId: 'r',
      queryText: null,
      nodes: [],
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

    const copyHotspot = { copy: () => Promise.resolve(), status: null as string | null }

    render(
      <AnalyzePlanGuideRail
        analysis={analysis}
        guideSectionOrder={[]}
        byId={new Map()}
        selectedNode={null}
        selectedNodeId={null}
        findingsForSelectedNode={[]}
        filteredFindings={[]}
        sortedOptimizationSuggestions={[]}
        jumpToNodeId={() => {}}
        copyHotspot={copyHotspot as ReturnType<typeof useCopyFeedback>}
        nodeLabel={() => 'op'}
        railLayout="stacked"
        railThreadStage
      />,
    )

    expect(screen.getByLabelText('Graph companion')).toHaveAttribute('data-pqat-rail-thread-stage', '1')
    cleanup()
  })
})
