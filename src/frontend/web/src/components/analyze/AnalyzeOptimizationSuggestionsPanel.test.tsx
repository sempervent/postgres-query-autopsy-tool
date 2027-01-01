import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { AnalyzedPlanNode, OptimizationSuggestion, PlanBottleneckInsight } from '../../api/types'
import * as copyModule from '../../presentation/copyToClipboard'
import { AnalyzeOptimizationSuggestionsPanel } from './AnalyzeOptimizationSuggestionsPanel'

vi.mock('../VirtualizedListColumn', () => ({
  VIRTUAL_LIST_THRESHOLD: 36,
  VirtualizedListColumn: function MockVirtualizedListColumn(props: {
    count: number
    children: (index: number) => ReactNode
  }) {
    return (
      <div data-testid="virtual-suggestion-list">
        {Array.from({ length: props.count }, (_, i) => (
          <div key={i} data-row-index={i}>
            {props.children(i)}
          </div>
        ))}
      </div>
    )
  },
}))

function baseSuggestion(overrides: Partial<OptimizationSuggestion>): OptimizationSuggestion {
  return {
    suggestionId: 'x',
    category: 'sort_ordering',
    suggestedActionType: 'review_sort',
    title: 't',
    summary: 's',
    details: '',
    rationale: 'r',
    confidence: 'medium',
    priority: 'medium',
    targetNodeIds: [],
    relatedFindingIds: [],
    relatedIndexInsightNodeIds: [],
    cautions: [],
    validationSteps: [],
    ...overrides,
  }
}

afterEach(() => {
  cleanup()
})

describe('AnalyzeOptimizationSuggestionsPanel grouped + virtual rows', () => {
  it('Phase 163: suggestion card uses compact inner layout (no duplicate category chip beside family hint)', () => {
    render(
      <AnalyzeOptimizationSuggestionsPanel
        sortedOptimizationSuggestions={[
          baseSuggestion({
            suggestionId: 'sg-1',
            category: 'index_experiment',
            suggestedActionType: 'create_index_candidate',
            title: 'Compact card',
          }),
        ]}
        expandedOptimizationId={null}
        setExpandedOptimizationId={() => {}}
        jumpToNodeId={() => {}}
        byId={new Map()}
        nodeLabel={(n) => n.nodeId}
      />,
    )
    const panel = screen.getByTestId('analyze-optimization-suggestions-panel')
    const card = panel.querySelector('.pqat-suggestionCardBody')
    expect(card).toBeTruthy()
    const metaChips = panel.querySelectorAll('.pqat-chip--suggestionMeta')
    expect(metaChips.length).toBeLessThanOrEqual(3)
  })

  it('Phase 162: uses lower-depth panel shell for suggestions (supporting surface, not a second report slab)', () => {
    render(
      <AnalyzeOptimizationSuggestionsPanel
        sortedOptimizationSuggestions={[baseSuggestion({ suggestionId: 'a', title: 'One' })]}
        expandedOptimizationId={null}
        setExpandedOptimizationId={() => {}}
        jumpToNodeId={() => {}}
        byId={new Map()}
        nodeLabel={(n) => n.nodeId}
      />,
    )
    const panel = screen.getByTestId('analyze-optimization-suggestions-panel')
    expect(panel).toHaveClass('pqat-panel--lowerDepth')
    expect(panel).toHaveAttribute('data-pqat-panel-depth', 'lower')
  })

  it('renders family section headers for each group when virtualized (flattened rows)', () => {
    const items: OptimizationSuggestion[] = []
    for (let i = 0; i < 6; i++) {
      items.push(
        baseSuggestion({
          suggestionId: `st-${i}`,
          category: 'statistics_maintenance',
          suggestedActionType: 'analyze_table',
          title: `Stats ${i}`,
        }),
      )
    }
    for (let i = 0; i < 6; i++) {
      items.push(
        baseSuggestion({
          suggestionId: `ix-${i}`,
          category: 'index_experiment',
          suggestedActionType: 'create_index_candidate',
          title: `Index ${i}`,
        }),
      )
    }

    const byId = new Map<string, AnalyzedPlanNode>()
    render(
      <AnalyzeOptimizationSuggestionsPanel
        sortedOptimizationSuggestions={items}
        expandedOptimizationId={null}
        setExpandedOptimizationId={() => {}}
        jumpToNodeId={() => {}}
        byId={byId}
        nodeLabel={(n) => n.nodeId}
      />,
    )

    const list = screen.getByTestId('virtual-suggestion-list')
    const headers = list.querySelectorAll('.pqat-suggestionVirtualHeader')
    expect(headers.length).toBe(2)
    expect(headers[0]?.textContent).toBe('Statistics & planner accuracy')
    expect(headers[1]?.textContent).toBe('Index experiments')
  })

  it('shows bottleneck tie-in when relatedBottleneckInsightIds resolves against bottlenecks', () => {
    const bottlenecks: PlanBottleneckInsight[] = [
      {
        insightId: 'bn_1',
        rank: 1,
        kind: 'time_exclusive',
        bottleneckClass: 'sortOrSpillPressure',
        causeHint: 'downstreamSymptom',
        headline: 'Heavy sort under root',
        detail: 'd',
        nodeIds: ['n1'],
        relatedFindingIds: [],
      },
    ]
    const s = baseSuggestion({
      suggestionId: 'sg1',
      title: 'Review sort inputs',
      relatedBottleneckInsightIds: ['bn_1'],
    })
    render(
      <AnalyzeOptimizationSuggestionsPanel
        sortedOptimizationSuggestions={[s]}
        expandedOptimizationId={null}
        setExpandedOptimizationId={() => {}}
        jumpToNodeId={() => {}}
        byId={new Map()}
        nodeLabel={(n) => n.nodeId}
        bottlenecks={bottlenecks}
      />,
    )
    expect(screen.getByLabelText('Linked bottleneck')).toBeInTheDocument()
    expect(screen.getByText(/^Bottleneck$/)).toBeInTheDocument()
    expect(screen.getByText(/Heavy sort under root/)).toBeInTheDocument()
    expect(screen.getByLabelText('Jump to bottleneck rank 1 in plan')).toBeInTheDocument()
  })

  it('Phase 165: when graph thread is active (compact band), experiments list is deferred behind a closed disclosure', () => {
    render(
      <AnalyzeOptimizationSuggestionsPanel
        sortedOptimizationSuggestions={[baseSuggestion({ suggestionId: 'sg-d', title: 'Deferred' })]}
        expandedOptimizationId={null}
        setExpandedOptimizationId={() => {}}
        jumpToNodeId={() => {}}
        byId={new Map()}
        nodeLabel={(n) => n.nodeId}
        compactBandIntro={true}
      />,
    )
    const defer = screen.getByTestId('analyze-suggestions-thread-defer')
    expect(defer.tagName).toBe('DETAILS')
    expect((defer as HTMLDetailsElement).open).toBe(false)
    expect(screen.queryByTestId('analyze-optimization-suggestions-intro')).toBeNull()
  })

  it('Phase 164: Full evidence uses compact structure and preserves rationale, details, cautions, validation', () => {
    const s = baseSuggestion({
      suggestionId: 'sg-full',
      title: 'Ev card',
      rationale: 'Core rationale line',
      details: 'Technical detail block',
      validationSteps: ['Step one'],
      cautions: ['Watch out'],
    })
    render(
      <AnalyzeOptimizationSuggestionsPanel
        sortedOptimizationSuggestions={[s]}
        expandedOptimizationId="sg-full"
        setExpandedOptimizationId={() => {}}
        jumpToNodeId={() => {}}
        byId={new Map()}
        nodeLabel={(n) => n.nodeId}
      />,
    )
    const ev = screen.getByTestId('analyze-suggestion-full-evidence')
    expect(ev).toHaveClass('pqat-suggestionFullEvidence')
    expect(within(ev).getByText('Core rationale line')).toBeInTheDocument()
    expect(within(ev).getByText('Technical detail block')).toBeInTheDocument()
    expect(within(ev).getByText('Watch out')).toBeInTheDocument()
    expect(within(ev).getByText('Step one')).toBeInTheDocument()
    expect(screen.queryByTestId('analyze-suggestion-context-fold')).toBeNull()
  })

  it('Phase 161: folds summary/why/bottleneck into Context details when not expanded', () => {
    const s = baseSuggestion({
      suggestionId: 'sg-ctx',
      title: 'Ctx card',
      summary: 'Summary body',
      whyItMatters: 'Because',
    })
    render(
      <AnalyzeOptimizationSuggestionsPanel
        sortedOptimizationSuggestions={[s]}
        expandedOptimizationId={null}
        setExpandedOptimizationId={() => {}}
        jumpToNodeId={() => {}}
        byId={new Map()}
        nodeLabel={(n) => n.nodeId}
      />,
    )
    const fold = screen.getByTestId('analyze-suggestion-context-fold')
    expect(fold.tagName).toBe('DETAILS')
    expect((fold as HTMLDetailsElement).open).toBe(false)
    expect(within(fold).getByText('Summary body')).toBeInTheDocument()
  })

  it('shows triage match cue when a suggestion links to the primary triage finding', () => {
    const s = baseSuggestion({
      suggestionId: 'sg-triage',
      title: 'Aligned suggestion',
      relatedFindingIds: ['finding-top'],
    })
    render(
      <AnalyzeOptimizationSuggestionsPanel
        sortedOptimizationSuggestions={[s]}
        expandedOptimizationId={null}
        setExpandedOptimizationId={() => {}}
        jumpToNodeId={() => {}}
        byId={new Map()}
        nodeLabel={(n) => n.nodeId}
        primaryTriageFindingId="finding-top"
      />,
    )
    expect(screen.getByTestId('analyze-suggestion-triage-match')).toHaveTextContent(/Matches primary/i)
  })

  it('Phase 149: hides Start-here triage match cue when summary triage is demoted vs graph local thread', () => {
    const s = baseSuggestion({
      suggestionId: 'sg-triage',
      title: 'Aligned suggestion',
      relatedFindingIds: ['finding-top'],
    })
    render(
      <AnalyzeOptimizationSuggestionsPanel
        sortedOptimizationSuggestions={[s]}
        expandedOptimizationId={null}
        setExpandedOptimizationId={() => {}}
        jumpToNodeId={() => {}}
        byId={new Map()}
        nodeLabel={(n) => n.nodeId}
        primaryTriageFindingId="finding-top"
        summaryTriageDemoted={true}
      />,
    )
    expect(screen.getByTestId('analyze-optimization-suggestions-panel')).toHaveAttribute(
      'data-pqat-suggestions-summary-demoted',
      '1',
    )
    expect(screen.queryByTestId('analyze-suggestion-triage-match')).not.toBeInTheDocument()
  })

  it('shows triage match when targets overlap primary finding nodes without relatedFindingIds', () => {
    const s = baseSuggestion({
      suggestionId: 'sg-node',
      title: 'Node overlap',
      relatedFindingIds: [],
      targetNodeIds: ['n-anchor'],
    })
    render(
      <AnalyzeOptimizationSuggestionsPanel
        sortedOptimizationSuggestions={[s]}
        expandedOptimizationId={null}
        setExpandedOptimizationId={() => {}}
        jumpToNodeId={() => {}}
        byId={new Map()}
        nodeLabel={(n) => n.nodeId}
        primaryTriageFindingId="finding-top"
        triageFocusNodeId={null}
        primaryFindingNodeIds={['n-anchor', 'n2']}
      />,
    )
    const card = screen.getByText('Node overlap').closest('.pqat-listRow--suggestion')
    expect(card).toBeTruthy()
    expect(within(card as HTMLElement).getByTestId('analyze-suggestion-triage-match')).toBeInTheDocument()
  })

  it('Copy for ticket invokes clipboard helper with structured payload', async () => {
    const spy = vi.spyOn(copyModule, 'copyToClipboard').mockResolvedValue(undefined)
    const s = baseSuggestion({
      suggestionId: 'sg-copy',
      title: 'Ticket title',
    })
    render(
      <AnalyzeOptimizationSuggestionsPanel
        sortedOptimizationSuggestions={[s]}
        expandedOptimizationId={null}
        setExpandedOptimizationId={() => {}}
        jumpToNodeId={() => {}}
        byId={new Map()}
        nodeLabel={(n) => n.nodeId}
        analysisId="aid-99"
      />,
    )
    const card = screen.getByText('Ticket title').closest('.pqat-listRow')
    expect(card).toBeTruthy()
    fireEvent.click(within(card as HTMLElement).getByTestId('analyze-suggestion-copy-ticket'))
    expect(spy).toHaveBeenCalledTimes(1)
    const payload = String(spy.mock.calls[0]?.[0])
    expect(payload).toContain('PQAT analysis: aid-99')
    expect(payload).toContain('Ticket title')
    expect(payload).toContain('[sg-copy]')
    spy.mockRestore()
  })
})
