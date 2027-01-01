import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AnalyzeGraphIssueSummary } from './AnalyzeGraphIssueSummary'
import type { AnalysisFinding } from '../../api/types'
import * as graphNodeIssueSummaryPresentation from '../../presentation/graphNodeIssueSummaryPresentation'

afterEach(() => {
  cleanup()
})

function F(partial: Partial<AnalysisFinding> & { findingId: string }): AnalysisFinding {
  return {
    findingId: partial.findingId,
    ruleId: partial.ruleId ?? 'r',
    category: partial.category ?? 0,
    title: partial.title ?? 't',
    summary: partial.summary ?? 's',
    explanation: partial.explanation ?? 'e',
    suggestion: partial.suggestion ?? 'sg',
    severity: partial.severity ?? 2,
    confidence: partial.confidence ?? 1,
    nodeIds: partial.nodeIds ?? ['n1'],
    evidence: partial.evidence ?? {},
  }
}

describe('AnalyzeGraphIssueSummary', () => {
  it('shows inline why + secondary cue + ranked branch when multiple findings cite the node (investigation)', () => {
    const onRanked = vi.fn()
    render(
      <AnalyzeGraphIssueSummary
        findingsForSelectedNode={[
          F({
            findingId: 'top',
            title: 'Primary issue on node',
            severity: 3,
            summary: 'First sentence explains impact. More follows.',
            ruleId: 'F.seq-scan-concern',
          }),
          F({
            findingId: 'second',
            title: 'Secondary buffer pressure',
            severity: 1,
            summary: 'Other aspect.',
            ruleId: 'R.other',
          }),
        ]}
        operatorLabel="Parallel Seq Scan · users"
        graphInvestigationActive
        onOpenRankedTopFinding={onRanked}
      />,
    )
    expect(screen.getByTestId('analyze-graph-issue-why-inline')).toHaveTextContent(/First sentence explains impact/)
    expect(screen.getByTestId('analyze-graph-issue-secondary-cue')).toHaveTextContent(/Also watch · Secondary buffer pressure/)
    expect(screen.getByTestId('analyze-graph-issue-secondary-cue')).toHaveTextContent(/More write-ups below/)
    expect(screen.getByTestId('analyze-graph-issue-ranked-branch')).toBeInTheDocument()
    expect(screen.getByTestId('analyze-graph-issue-open-ranked-top')).toHaveTextContent('Open')
    fireEvent.click(screen.getByTestId('analyze-graph-issue-open-ranked-top'))
    expect(onRanked).toHaveBeenCalledWith(
      'top',
      expect.objectContaining({
        fromGraphIssueBand: true,
        graphPivotLocalCitationCount: 2,
        graphPivotFromIssueBandNonPrimary: false,
      }),
    )
    fireEvent.change(screen.getByTestId('analyze-graph-issue-ranked-writeup-select'), { target: { value: 'second' } })
    fireEvent.click(screen.getByTestId('analyze-graph-issue-open-ranked-top'))
    expect(onRanked).toHaveBeenLastCalledWith(
      'second',
      expect.objectContaining({
        fromGraphIssueBand: true,
        graphPivotLocalCitationCount: 2,
        graphPivotFromIssueBandNonPrimary: true,
      }),
    )
  })

  it('Phase 145: restores remembered write-up select + chosen cue when session id is non-strongest', () => {
    const onPick = vi.fn()
    const onRanked = vi.fn()
    render(
      <AnalyzeGraphIssueSummary
        findingsForSelectedNode={[
          F({ findingId: 'top', title: 'Primary issue on node', severity: 3, summary: 'A.', ruleId: 'F.a' }),
          F({ findingId: 'second', title: 'Secondary buffer pressure', severity: 1, summary: 'B.', ruleId: 'R.b' }),
        ]}
        operatorLabel="op"
        graphInvestigationActive
        onOpenRankedTopFinding={onRanked}
        sessionRankedFindingId="second"
        onSessionRankedFindingPick={onPick}
      />,
    )
    const sel = screen.getByTestId('analyze-graph-issue-ranked-writeup-select') as HTMLSelectElement
    expect(sel.value).toBe('second')
    expect(screen.getByTestId('analyze-graph-issue-chosen-path-cue')).toBeInTheDocument()
    expect(screen.getByTestId('analyze-graph-issue-secondary-cue')).toHaveTextContent(/Other write-ups below/)
    expect(screen.getByTestId('analyze-graph-issue-open-ranked-top')).toHaveTextContent('Open chosen')
    fireEvent.click(screen.getByTestId('analyze-graph-issue-open-ranked-top'))
    expect(onPick).toHaveBeenCalledWith('second')
    expect(onRanked).toHaveBeenCalledWith(
      'second',
      expect.objectContaining({ graphPivotFromIssueBandNonPrimary: true }),
    )
  })

  it('Phase 153: renders neutral anchored band when issue model is unexpectedly absent', () => {
    const spy = vi.spyOn(graphNodeIssueSummaryPresentation, 'buildGraphNodeIssueSummary').mockReturnValue(null)
    render(
      <AnalyzeGraphIssueSummary
        findingsForSelectedNode={[F({ findingId: 'solo', title: 'Only issue', severity: 2, summary: 'Summary.', ruleId: 'test' })]}
        operatorLabel="Seq Scan · t"
        graphInvestigationActive
        onOpenRankedTopFinding={() => {}}
      />,
    )
    const host = document.getElementById('analyze-plan-issue-band')
    expect(host).not.toBeNull()
    expect(host).toHaveAttribute('data-pqat-graph-issue-band', 'neutral')
    expect(screen.getByTestId('analyze-graph-issue-summary')).toBeInTheDocument()
    expect(screen.getByText('Live thread')).toBeInTheDocument()
    expect(screen.getByText(/Seq Scan · t · No headline/i)).toBeInTheDocument()
    spy.mockRestore()
  })

  it('uses full-write-up label when only one finding cites the node', () => {
    render(
      <AnalyzeGraphIssueSummary
        findingsForSelectedNode={[
          F({
            findingId: 'solo',
            title: 'Only issue',
            severity: 2,
            summary: 'Summary.',
            ruleId: 'test',
          }),
        ]}
        operatorLabel="op"
        graphInvestigationActive
        onOpenRankedTopFinding={() => {}}
      />,
    )
    expect(screen.queryByTestId('analyze-graph-issue-secondary-cue')).toBeNull()
    expect(screen.queryByTestId('analyze-graph-issue-ranked-branch')).toBeNull()
    expect(screen.getByTestId('analyze-graph-issue-open-ranked-top')).toHaveTextContent('Open write-up')
  })
})
