import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { AnalyzeSummaryCard } from './AnalyzeSummaryCard'
import type { PlanAnalysisResult } from '../../api/types'
import { ANALYZE_SUMMARY_TAKEAWAY_FOLD_BODY_ID } from '../../presentation/analyzeWayfindingAnchors'

afterEach(() => {
  cleanup()
})

function minimalAnalysis(): PlanAnalysisResult {
  return {
    analysisId: 'test-a',
    rootNodeId: 'r',
    queryText: null,
    artifactAccess: null,
    planStory: null,
    planInputNormalization: null,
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
}

const copyShareLink = { copy: vi.fn().mockResolvedValue(undefined), status: null as string | null }

describe('AnalyzeSummaryCard', () => {
  it('Phase 148: folds Start here when active local finding conflicts with triage primary', () => {
    render(
      <AnalyzeSummaryCard
        analysis={minimalAnalysis()}
        triageBundle={{
          takeaway: {
            headline: 'Global top finding',
            supportingLine: 'Support.',
            focusNodeId: 'n1',
            primaryFindingId: 'f-global',
          },
          scanSignals: [{ label: 'Other', findingId: 'f-other', focusNodeId: 'n2' }],
        }}
        appConfig={null}
        sendExplainMetadata={false}
        selectedNodeId="n1"
        investigationChromeQuiet={false}
        chosenThreadOverridesStrongest
        activeLocalFindingId="f-local-alt"
        triagePrimaryFindingId="f-global"
        locationPathname="/"
        copyShareLink={copyShareLink as never}
        setAnalysis={vi.fn()}
        jumpToNodeId={vi.fn()}
      />,
    )
    const takeaway = screen.getByTestId('analyze-summary-takeaway')
    expect(takeaway.tagName).toBe('DETAILS')
    expect(takeaway).toHaveAttribute('data-pqat-summary-triage-demoted', '1')
    expect(screen.getByTestId('analyze-summary-demoted-orient')).toHaveTextContent(/Ranked/i)
    expect(screen.getByTestId('analyze-summary-demoted-quick')).toBeInTheDocument()
    expect(screen.getByTestId('analyze-summary-demoted-quick')).toHaveClass('pqat-summaryDemotedToolbar')
    expect(screen.getByTestId('analyze-summary-demoted-shell')).toBeInTheDocument()
    expect(screen.getByRole('toolbar', { name: /Quick moves/i })).toBeInTheDocument()
    const sm = screen.getByText(/Plan triage ·/).closest('summary')
    expect(sm).toHaveAttribute('aria-expanded', 'false')
    expect(sm).toHaveAttribute('aria-controls', ANALYZE_SUMMARY_TAKEAWAY_FOLD_BODY_ID)
    expect(document.getElementById(ANALYZE_SUMMARY_TAKEAWAY_FOLD_BODY_ID)).not.toBeNull()
    expect(screen.queryByTestId('analyze-summary-jump-plan-band')).toBeNull()
    expect(screen.getByTestId('analyze-summary-open-global-start')).toBeInTheDocument()
  })

  it('Phase 150: demoted conflict shows plan-band jump when handler provided', () => {
    const jump = vi.fn()
    render(
      <AnalyzeSummaryCard
        analysis={minimalAnalysis()}
        triageBundle={{
          takeaway: {
            headline: 'Global top finding',
            supportingLine: 'Support.',
            focusNodeId: 'n1',
            primaryFindingId: 'f-global',
          },
          scanSignals: [{ label: 'Other', findingId: 'f-other', focusNodeId: 'n2' }],
        }}
        appConfig={null}
        sendExplainMetadata={false}
        selectedNodeId="n1"
        investigationChromeQuiet={false}
        chosenThreadOverridesStrongest
        activeLocalFindingId="f-local-alt"
        triagePrimaryFindingId="f-global"
        locationPathname="/"
        copyShareLink={copyShareLink as never}
        setAnalysis={vi.fn()}
        jumpToNodeId={vi.fn()}
        onJumpToPlanIssueBand={jump}
      />,
    )
    expect(screen.getByTestId('analyze-summary-jump-plan-band').closest('summary')).toBeNull()
    fireEvent.click(screen.getByTestId('analyze-summary-jump-plan-band'))
    expect(jump).toHaveBeenCalledTimes(1)
  })

  it('Phase 151: demoted quick row exposes Ranked jump when handler provided', () => {
    const ranked = vi.fn()
    render(
      <AnalyzeSummaryCard
        analysis={minimalAnalysis()}
        triageBundle={{
          takeaway: {
            headline: 'Global top finding',
            supportingLine: 'Support.',
            focusNodeId: 'n1',
            primaryFindingId: 'f-global',
          },
          scanSignals: [{ label: 'Other', findingId: 'f-other', focusNodeId: 'n2' }],
        }}
        appConfig={null}
        sendExplainMetadata={false}
        selectedNodeId="n1"
        investigationChromeQuiet={false}
        chosenThreadOverridesStrongest
        activeLocalFindingId="f-local-alt"
        triagePrimaryFindingId="f-global"
        locationPathname="/"
        copyShareLink={copyShareLink as never}
        setAnalysis={vi.fn()}
        jumpToNodeId={vi.fn()}
        onJumpToPlanIssueBand={vi.fn()}
        onJumpRankedDeepEvidence={ranked}
      />,
    )
    fireEvent.click(screen.getByTestId('analyze-summary-jump-ranked'))
    expect(ranked).toHaveBeenCalledTimes(1)
  })

  it('Phase 151: hidden workspace cue when plan workspace is layout-hidden', () => {
    const reveal = vi.fn()
    render(
      <AnalyzeSummaryCard
        analysis={minimalAnalysis()}
        triageBundle={{
          takeaway: {
            headline: 'Global top finding',
            supportingLine: 'Support.',
            focusNodeId: 'n1',
            primaryFindingId: 'f-global',
          },
          scanSignals: [],
        }}
        appConfig={null}
        sendExplainMetadata={false}
        selectedNodeId="n1"
        investigationChromeQuiet={false}
        chosenThreadOverridesStrongest
        activeLocalFindingId="f-local-alt"
        triagePrimaryFindingId="f-global"
        locationPathname="/"
        copyShareLink={copyShareLink as never}
        setAnalysis={vi.fn()}
        jumpToNodeId={vi.fn()}
        workspacePanelVisible={false}
        onRevealWorkspace={reveal}
      />,
    )
    fireEvent.click(within(screen.getByTestId('analyze-summary-hidden-workspace-cue')).getByRole('button', { name: /Show workspace/i }))
    expect(reveal).toHaveBeenCalledTimes(1)
  })

  it('Phase 148: keeps Start here hero when chosen override aligns with triage primary finding id', () => {
    render(
      <AnalyzeSummaryCard
        analysis={minimalAnalysis()}
        triageBundle={{
          takeaway: {
            headline: 'Same as triage',
            supportingLine: 'Support.',
            focusNodeId: 'n1',
            primaryFindingId: 'f-same',
          },
          scanSignals: [{ label: 'Next', findingId: 'f2', focusNodeId: 'n2' }],
        }}
        appConfig={null}
        sendExplainMetadata={false}
        selectedNodeId="n1"
        investigationChromeQuiet={false}
        chosenThreadOverridesStrongest
        activeLocalFindingId="f-same"
        triagePrimaryFindingId="f-same"
        locationPathname="/"
        copyShareLink={copyShareLink as never}
        setAnalysis={vi.fn()}
        jumpToNodeId={vi.fn()}
      />,
    )
    const takeaway = screen.getByTestId('analyze-summary-takeaway')
    expect(takeaway.tagName).toBe('DIV')
    expect(takeaway).not.toHaveAttribute('data-pqat-summary-triage-demoted')
  })

  it('Phase 148: drops Then-scan row that duplicates the active local finding when chosen overrides', () => {
    render(
      <AnalyzeSummaryCard
        analysis={minimalAnalysis()}
        triageBundle={{
          takeaway: {
            headline: 'Global top',
            supportingLine: 'Support.',
            focusNodeId: 'n1',
            primaryFindingId: 'f-global',
          },
          scanSignals: [
            { label: 'Active duplicate', findingId: 'f-dup', focusNodeId: 'n2' },
            { label: 'Other', findingId: 'f-other', focusNodeId: 'n3' },
          ],
        }}
        appConfig={null}
        sendExplainMetadata={false}
        selectedNodeId="n1"
        investigationChromeQuiet={false}
        chosenThreadOverridesStrongest
        activeLocalFindingId="f-dup"
        triagePrimaryFindingId="f-global"
        locationPathname="/"
        copyShareLink={copyShareLink as never}
        setAnalysis={vi.fn()}
        jumpToNodeId={vi.fn()}
      />,
    )
    expect(screen.getByTestId('analyze-scan-signals')).toBeInTheDocument()
    expect(screen.getByTestId('analyze-scan-signals')).toHaveTextContent('Other')
    expect(screen.getByTestId('analyze-scan-signals')).not.toHaveTextContent('Active duplicate')
  })
})
