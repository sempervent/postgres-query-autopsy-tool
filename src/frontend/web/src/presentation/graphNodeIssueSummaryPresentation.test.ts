import { describe, expect, it } from 'vitest'
import { buildGraphNodeIssueSummary, firstWhyClause } from './graphNodeIssueSummaryPresentation'
import type { AnalysisFinding } from '../api/types'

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

describe('firstWhyClause', () => {
  it('prefers first sentence when reasonable', () => {
    expect(firstWhyClause('Heavy seq scan on hot path. Consider index.')).toBe('Heavy seq scan on hot path.')
  })

  it('truncates long single span', () => {
    const long = 'x'.repeat(200)
    expect(firstWhyClause(long).length).toBeLessThanOrEqual(151)
  })
})

describe('buildGraphNodeIssueSummary', () => {
  it('returns null for empty list', () => {
    expect(buildGraphNodeIssueSummary([])).toBeNull()
  })

  it('uses strongest finding fields', () => {
    const out = buildGraphNodeIssueSummary([
      F({
        findingId: 'a',
        title: 'Seq scan dominates cost',
        severity: 3,
        summary: 'Most time is spent reading heap pages. Index may help.',
      }),
    ])
    expect(out?.severity).toBe(3)
    expect(out?.problemTitle).toContain('Seq scan')
    expect(out?.whyMatters.length).toBeGreaterThan(10)
    expect(out?.inspectActionLine.length).toBeGreaterThan(20)
    expect(out?.inspectSupportLine).toMatch(/Ranked/i)
  })

  it('investigation mode uses compact inspect lines', () => {
    const out = buildGraphNodeIssueSummary(
      [
        F({
          findingId: 'a',
          ruleId: 'F.seq-scan-concern',
          title: 'Seq scan dominates cost',
          severity: 3,
          summary: 'Most time is spent reading heap pages. Index may help.',
        }),
      ],
      { investigationActive: true },
    )
    expect(out?.inspectActionLine).toMatch(/Verify filters|planned vs actual/i)
    expect(out?.inspectActionLine.length).toBeLessThanOrEqual(120)
    expect(out?.secondaryLocalCue).toBeNull()
  })

  it('Phase 143: adds secondaryLocalCue when multiple findings cite the node', () => {
    const out = buildGraphNodeIssueSummary([
      F({ findingId: 'a', title: 'First ranked title', severity: 3, summary: 's1' }),
      F({ findingId: 'b', title: 'Second ranked signal is longer than typical', severity: 2, summary: 's2' }),
    ])
    expect(out?.secondaryLocalCue).toMatch(/^Also watch · /)
    expect(out?.secondaryLocalCue).toContain('Second ranked signal')
    const out3 = buildGraphNodeIssueSummary([
      F({ findingId: 'a', title: 'A', severity: 3 }),
      F({ findingId: 'b', title: 'B', severity: 2 }),
      F({ findingId: 'c', title: 'C', severity: 1 }),
    ])
    expect(out3?.secondaryLocalCue).toMatch(/\+1 more cite this node/)
  })
})
