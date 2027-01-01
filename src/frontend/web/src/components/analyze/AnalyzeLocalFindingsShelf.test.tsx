import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, within } from '@testing-library/react'
import { AnalyzeLocalFindingsShelf } from './AnalyzeLocalFindingsShelf'
import type { AnalysisFinding } from '../../api/types'

function F(id: string, title: string): AnalysisFinding {
  return {
    findingId: id,
    ruleId: 'r',
    category: 0,
    title,
    summary: 's',
    explanation: 'e',
    suggestion: 'sg',
    severity: 1,
    confidence: 1,
    nodeIds: ['n1'],
    evidence: {},
  }
}

describe('AnalyzeLocalFindingsShelf', () => {
  it('shows truncation cue when more findings than preview slots', () => {
    const findings = [F('a', 'A'), F('b', 'B'), F('c', 'C')]
    const { container } = render(
      <AnalyzeLocalFindingsShelf variant="workspace" findings={findings} onSeeInRankedList={() => {}} testId="test-shelf" />,
    )
    expect(within(container).getByTestId('analyze-local-evidence-truncation-cue')).toHaveTextContent(/Previews 2 of 3/)
  })

  it('omits truncation cue when all findings fit previews', () => {
    const { container } = render(
      <AnalyzeLocalFindingsShelf variant="workspace" findings={[F('a', 'A'), F('b', 'B')]} onSeeInRankedList={() => {}} />,
    )
    expect(within(container).queryByTestId('analyze-local-evidence-truncation-cue')).toBeNull()
  })

  it('invokes onSeeInRankedList from Open in ranked list', () => {
    const onSee = vi.fn()
    const { container } = render(<AnalyzeLocalFindingsShelf variant="workspace" findings={[F('x', 'X')]} onSeeInRankedList={onSee} />)
    fireEvent.click(within(container).getByTestId('analyze-local-findings-shelf-see-x'))
    expect(onSee).toHaveBeenCalledWith('x')
  })

  it('compact workspace preview uses shorter Ranked CTA copy', () => {
    const { container } = render(
      <AnalyzeLocalFindingsShelf
        variant="workspace"
        compactWorkspacePreview
        findings={[F('x', 'X')]}
        onSeeInRankedList={() => {}}
      />,
    )
    expect(within(container).getByText('Open write-up')).toBeInTheDocument()
    expect(within(container).getByText('More in Ranked')).toBeInTheDocument()
  })

  it('folds ranked previews under a disclosure when foldPreviewsInDetails', () => {
    const { container } = render(
      <AnalyzeLocalFindingsShelf
        variant="workspace"
        compactWorkspacePreview
        foldPreviewsInDetails
        findings={[F('x', 'X')]}
        onSeeInRankedList={() => {}}
      />,
    )
    expect(within(container).getByTestId('analyze-graph-local-shelf-fold-summary')).toHaveTextContent(/More in Ranked/)
  })

  it('hides top finding Ranked button when hideTopFindingRankedButton', () => {
    const { container } = render(
      <AnalyzeLocalFindingsShelf
        variant="workspace"
        compactWorkspacePreview
        findings={[F('top', 'Top title'), F('second', 'Second title')]}
        onSeeInRankedList={() => {}}
        testId="shelf"
        hideTopFindingRankedButton
      />,
    )
    expect(within(container).queryByTestId('shelf-see-top')).toBeNull()
    expect(within(container).getByTestId('shelf-see-second')).toBeInTheDocument()
  })

  it('omitPreviewSummaries hides preview summary paragraphs in compact workspace', () => {
    const { container } = render(
      <AnalyzeLocalFindingsShelf
        variant="workspace"
        compactWorkspacePreview
        findings={[F('a', 'A'), F('b', 'B')]}
        onSeeInRankedList={() => {}}
        omitPreviewSummaries
      />,
    )
    expect(container.querySelectorAll('.pqat-localFindingPreview__summary').length).toBe(0)
  })

  it('Phase 144: suppressWorkspaceRankedRowButtons hides Ranked CTAs but keeps titles', () => {
    const onSee = vi.fn()
    const { container } = render(
      <AnalyzeLocalFindingsShelf
        variant="workspace"
        compactWorkspacePreview
        hideTopFindingRankedButton
        suppressWorkspaceRankedRowButtons
        findings={[F('a', 'A long title'), F('b', 'B long title'), F('c', 'C long title')]}
        onSeeInRankedList={onSee}
        testId="shelf"
      />,
    )
    expect(within(container).getByText('Citation titles')).toBeInTheDocument()
    expect(within(container).queryByTestId('shelf-see-a')).toBeNull()
    expect(within(container).queryByTestId('shelf-see-b')).toBeNull()
    expect(within(container).getByTestId('analyze-local-evidence-truncation-cue')).toHaveTextContent(/graph band/i)
    expect(within(container).getByTestId('shelf-title-c')).toBeInTheDocument()
    expect(onSee).not.toHaveBeenCalled()
  })

  it('Phase 146: chosen thread marks active preview row + truncation mentions picked citation', () => {
    const { container } = render(
      <AnalyzeLocalFindingsShelf
        variant="workspace"
        compactWorkspacePreview
        hideTopFindingRankedButton
        suppressWorkspaceRankedRowButtons
        findings={[F('a', 'A long title'), F('b', 'B long title'), F('c', 'C long title')]}
        onSeeInRankedList={() => {}}
        testId="shelf"
        activeLocalFindingId="b"
        chosenThreadOverridesStrongest
      />,
    )
    const bRow = container.querySelector('[data-pqat-preview-finding-id="b"]')
    expect(bRow).toHaveAttribute('data-pqat-local-preview-active-thread', '1')
    expect(within(container).getByTestId('analyze-local-evidence-truncation-cue')).toHaveTextContent(/follows your pick/i)
  })
})
