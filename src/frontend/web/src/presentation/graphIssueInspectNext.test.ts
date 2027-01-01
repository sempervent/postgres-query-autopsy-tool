import { describe, expect, it } from 'vitest'
import { inspectNextFromFinding } from './graphIssueInspectNext'
import type { AnalysisFinding } from '../api/types'

function F(ruleId: string): AnalysisFinding {
  return {
    findingId: 'x',
    ruleId,
    category: 0,
    title: 't',
    summary: 's',
    explanation: 'e',
    suggestion: 'sg',
    severity: 2,
    confidence: 1,
    evidence: {},
  }
}

describe('inspectNextFromFinding', () => {
  it('maps buffer read hotspot', () => {
    const o = inspectNextFromFinding(F('D.buffer-read-hotspot'))
    expect(o.actionLine).toMatch(/shared read|buffer/i)
  })

  it('maps seq scan concern', () => {
    const o = inspectNextFromFinding(F('F.seq-scan-concern'))
    expect(o.actionLine).toMatch(/index|filter|estimate/i)
  })

  it('maps nested loop amplification', () => {
    const o = inspectNextFromFinding(F('E.nested-loop-amplification'))
    expect(o.actionLine).toMatch(/join|row count|mis-estimat/i)
  })

  it('falls back for unknown rule', () => {
    const o = inspectNextFromFinding(F('Z.unknown-custom-rule'))
    expect(o.actionLine).toMatch(/timings|graph/i)
    expect(o.supportLine).toMatch(/Ranked/i)
  })

  it('investigation mode shortens seq-scan guidance', () => {
    const o = inspectNextFromFinding(F('F.seq-scan-concern'), { investigationActive: true })
    expect(o.actionLine.length).toBeLessThan(120)
    expect(o.actionLine).toMatch(/filter|row|index/i)
    expect(o.supportLine).toMatch(/Ranked|node/i)
  })
})
