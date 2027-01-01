import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { AnalyzeFindingsPanel } from '../components/analyze/AnalyzeFindingsPanel'
import { useCopyFeedback } from '../presentation/useCopyFeedback'
import { VIRTUAL_LIST_THRESHOLD } from '../components/VirtualizedListColumn'

const copyFinding = { copy: vi.fn(async () => {}), status: null as string | null }

afterEach(() => cleanup())

function makeFinding(i: number) {
  return {
    findingId: `f-${i}`,
    ruleId: 'r',
    severity: 1,
    confidence: 1,
    category: 0,
    title: `Title ${i}`,
    summary: 's',
    explanation: 'e',
    evidence: {},
    suggestion: 'sg',
    nodeIds: ['n1'],
  }
}

test('Phase 164: Ranked write-up uses compact lead / explanation / suggestion structure', () => {
  const findings = [makeFinding(0)]
  const { container } = render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  fireEvent.click(screen.getByText('Write-up'))
  expect(container.querySelector('.pqat-rankedFindingWriteup__lead')).toHaveTextContent('s')
  expect(container.querySelector('.pqat-rankedFindingWriteup__explanation')).toHaveTextContent('e')
  expect(container.querySelector('.pqat-rankedFindingWriteup__suggestionText')).toHaveTextContent('sg')
})

test('Phase 163: Ranked rows use compact evidence layout (title line + rule meta)', () => {
  const findings = [makeFinding(0)]
  const { container } = render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  expect(container.querySelector('.pqat-rankedFindingRow__titleLine')).toBeTruthy()
  expect(container.querySelector('.pqat-rankedFindingRow__rule')).toHaveTextContent(/r · 0/)
})

test('Phase 162: Ranked shell uses progressive-depth hooks (lower panel weight)', () => {
  const findings = [makeFinding(0)]
  const { container } = render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  const root = container.querySelector('#analyze-ranked-findings')
  expect(root?.className).toMatch(/pqat-panel--lowerDepth/)
  expect(root).toHaveAttribute('data-pqat-panel-depth', 'lower')
  expect(container.querySelector('.pqat-rankedFindingRow')).toBeTruthy()
})

test('short findings list stays non-virtual (no scroll window aria)', () => {
  const n = Math.max(0, VIRTUAL_LIST_THRESHOLD - 1)
  const findings = Array.from({ length: n }, (_, i) => makeFinding(i))
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  expect(screen.queryByLabelText('Findings list (scroll for more)')).toBeNull()
})

test('graph pivot shows continuity hint beside thread line', () => {
  const findings = [makeFinding(0)]
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      graphPivotFindingId="f-0"
      rankedHandoffOrigin="session"
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  expect(screen.getByText('From plan')).toBeInTheDocument()
  const contract = screen.getByTestId('analyze-visual-ranked-continuation-contract')
  expect(contract).toBeInTheDocument()
  expect(contract).toHaveAttribute('role', 'region')
  expect(contract.getAttribute('aria-labelledby')).toBe('analyze-ranked-findings-heading')
  const hint = screen.getByTestId('analyze-ranked-handoff-hint')
  expect(contract.getAttribute('aria-describedby')).toBe(hint.id)
  expect(hint).toHaveAttribute('data-pqat-ranked-handoff-origin', 'session')
  const h2 = within(contract).getByRole('heading', { name: 'Full write-ups' })
  expect(h2).not.toHaveAttribute('aria-describedby')
})

test('graph pivot after restored analysis uses reopened thread label', () => {
  const findings = [makeFinding(0)]
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      graphPivotFindingId="f-0"
      rankedHandoffOrigin="link"
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  expect(screen.getByText('From plan — reopened')).toBeInTheDocument()
  expect(screen.getByTestId('analyze-ranked-handoff-hint')).toHaveAttribute('data-pqat-ranked-handoff-origin', 'link')
})

test('graph pivot from graph issue band uses distinct continuity thread label', () => {
  const findings = [makeFinding(0)]
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      graphPivotFindingId="f-0"
      graphPivotFromIssueBand
      rankedHandoffOrigin="session"
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  expect(screen.getByTestId('analyze-ranked-handoff-hint')).toHaveTextContent('Thread · write-up')
  expect(
    screen.getByRole('button', { name: /Finding: Title 0\. Thread · write-up\./i }),
  ).toHaveAttribute('data-pqat-graph-pivot-from-issue-band', '1')
})

test('graph pivot from graph issue band with multiple local citations uses cluster thread copy', () => {
  const findings = [makeFinding(0)]
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      graphPivotFindingId="f-0"
      graphPivotFromIssueBand
      graphPivotLocalCitationCount={3}
      rankedHandoffOrigin="session"
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  expect(screen.getByTestId('analyze-ranked-handoff-hint')).toHaveTextContent('Strongest · 3 cites · write-up')
})

test('graph pivot from graph issue band non-primary cluster uses alternate thread copy + pivot tier', () => {
  const findings = [makeFinding(0), makeFinding(1)]
  const { container } = render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      graphPivotFindingId="f-1"
      graphPivotFromIssueBand
      graphPivotLocalCitationCount={3}
      graphPivotFromIssueBandNonPrimary
      rankedHandoffOrigin="session"
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  expect(screen.getByTestId('analyze-ranked-handoff-hint')).toHaveTextContent('Chosen · write-up')
  const row = container.querySelector('[data-finding-id="f-1"]')
  expect(row).toBeTruthy()
  expect(row).toHaveAttribute('data-pqat-graph-pivot-tier', 'alternate')
})

test('restored analysis without graph pivot shows ranked band hint on root describedby', () => {
  const findings = [makeFinding(0)]
  const { container } = render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      rankedHandoffOrigin="link"
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  const root = container.querySelector('#analyze-ranked-findings')
  expect(root).toBeTruthy()
  const restored = screen.getByTestId('analyze-ranked-restored-hint')
  expect(restored).toHaveTextContent(/Ranked — reopened/)
  expect(root!.getAttribute('aria-describedby')).toBe(restored.id)
})

test('long findings list uses virtual scroll region label and count hint', () => {
  const findings = Array.from({ length: VIRTUAL_LIST_THRESHOLD + 4 }, (_, i) => makeFinding(i))
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  expect(screen.getByLabelText('Findings list (scroll for more)')).toBeInTheDocument()
  expect(screen.getByText(new RegExp(`${findings.length} findings in a scrollable window`))).toBeInTheDocument()
})

test('rankedSuppressIntro omits depth intro paragraph', () => {
  const findings = [makeFinding(0)]
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId="n1"
      rankedDepthLayout
      rankedSuppressIntro
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  expect(screen.queryByTestId('analyze-ranked-findings-intro')).toBeNull()
  expect(screen.getByRole('heading', { name: 'Full write-ups' })).toBeInTheDocument()
  expect(document.getElementById('analyze-ranked-findings')).toHaveAttribute('data-pqat-ranked-heading-mode', 'fullWriteups')
})

test('Phase 150: demoted Ranked wayfind jump invokes handler', () => {
  const jump = vi.fn()
  const findings = [makeFinding(0)]
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId="n1"
      rankedDepthLayout
      rankedSuppressIntro
      summaryTriageDemoted
      onJumpRankedForActiveThread={jump}
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  expect(screen.getByTestId('analyze-ranked-demoted-summary-wayfind')).toHaveTextContent(/graph thread/i)
  fireEvent.click(screen.getByTestId('analyze-ranked-jump-active-writeup'))
  expect(jump).toHaveBeenCalledTimes(1)
})

test('Phase 155: Ranked → live thread return invokes handler (default head)', () => {
  const back = vi.fn()
  const findings = [makeFinding(0)]
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId="n1"
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
      onReturnToLiveThread={back}
    />,
  )
  fireEvent.click(screen.getByTestId('analyze-ranked-return-live-thread'))
  expect(back).toHaveBeenCalledTimes(1)
})

test('Phase 155: Ranked → live thread return in pivot continuity head', () => {
  const back = vi.fn()
  const findings = [makeFinding(0)]
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      graphPivotFindingId="f-0"
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
      onReturnToLiveThread={back}
    />,
  )
  fireEvent.click(screen.getByTestId('analyze-ranked-return-live-thread'))
  expect(back).toHaveBeenCalledTimes(1)
})

test('Phase 155: omits Ranked return control when handler absent', () => {
  const findings = [makeFinding(0)]
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId="n1"
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  expect(screen.queryByTestId('analyze-ranked-return-live-thread')).toBeNull()
})

test('Phase 161: ranked row write-up is a closed details fold by default', () => {
  const findings = [makeFinding(0)]
  render(
    <AnalyzeFindingsPanel
      findingSearch=""
      setFindingSearch={() => {}}
      minSeverity={0}
      setMinSeverity={() => {}}
      filteredFindings={findings}
      selectedNodeId={null}
      jumpToNodeId={() => {}}
      byId={new Map()}
      copyFinding={copyFinding as ReturnType<typeof useCopyFeedback>}
    />,
  )
  const writeup = screen.getByTestId('analyze-ranked-finding-writeup')
  expect(writeup.tagName).toBe('DETAILS')
  expect((writeup as HTMLDetailsElement).open).toBe(false)
})
