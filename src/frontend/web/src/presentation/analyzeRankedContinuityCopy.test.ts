import { describe, expect, it } from 'vitest'
import {
  ANALYZE_RANKED_BAND_RESTORED_HINT,
  analyzeRankedGraphBandArrivalCue,
  analyzeRankedPivotThreadLabel,
} from './analyzeRankedContinuityCopy'

describe('analyzeRankedContinuityCopy', () => {
  it('keeps in-session pivot thread calm', () => {
    expect(analyzeRankedPivotThreadLabel('session')).toBe('From plan')
  })

  it('marks graph-pivot thread when the analysis was restored from a link', () => {
    expect(analyzeRankedPivotThreadLabel('link')).toBe('From plan — reopened')
  })

  it('uses graph-band handoff thread copy when opened from the graph issue band', () => {
    expect(analyzeRankedPivotThreadLabel('session', { fromGraphIssueBand: true })).toBe('Thread · write-up')
  })

  it('combines graph-band handoff with reopened suffix for link-restored analyses', () => {
    expect(analyzeRankedPivotThreadLabel('link', { fromGraphIssueBand: true })).toBe('Thread · write-up — reopened')
  })

  it('Phase 143: graph-band cluster uses strongest-of-N thread copy', () => {
    expect(analyzeRankedPivotThreadLabel('session', { fromGraphIssueBand: true, graphPivotLocalCitationCount: 3 })).toBe(
      'Strongest · 3 cites · write-up',
    )
    expect(analyzeRankedPivotThreadLabel('link', { fromGraphIssueBand: true, graphPivotLocalCitationCount: 2 })).toBe(
      'Strongest · 2 cites · write-up — reopened',
    )
  })

  it('Phase 143: graph-band arrival cue reflects single vs cluster', () => {
    expect(analyzeRankedGraphBandArrivalCue(1)).toContain('Full write-up for this thread')
    expect(analyzeRankedGraphBandArrivalCue(4)).toContain('4 findings cite this node')
  })

  it('Phase 145: non-primary graph-band pick uses chosen-local thread + arrival copy', () => {
    expect(
      analyzeRankedPivotThreadLabel('session', {
        fromGraphIssueBand: true,
        graphPivotLocalCitationCount: 3,
        graphPivotFromIssueBandNonPrimary: true,
      }),
    ).toBe('Chosen · write-up')
    expect(
      analyzeRankedPivotThreadLabel('link', {
        fromGraphIssueBand: true,
        graphPivotLocalCitationCount: 2,
        graphPivotFromIssueBandNonPrimary: true,
      }),
    ).toBe('Chosen · write-up — reopened')
    expect(analyzeRankedGraphBandArrivalCue(3, { openedNonPrimary: true })).toContain('Chosen row')
    expect(analyzeRankedGraphBandArrivalCue(3, { openedNonPrimary: true })).toContain('strongest still listed')
  })

  it('exposes a stable band hint for the non-pivot restored band', () => {
    expect(ANALYZE_RANKED_BAND_RESTORED_HINT).toBe('Ranked — reopened')
  })
})
