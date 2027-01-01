import { describe, expect, it } from 'vitest'
import { resolveActiveLocalThread, shouldSuppressSelectedNodeTriageContinuityCue } from './analyzeActiveLocalThread'
import type { AnalysisFinding } from '../api/types'

function F(id: string, sev = 2): AnalysisFinding {
  return {
    findingId: id,
    ruleId: 'r',
    category: 0,
    title: id,
    summary: 's',
    explanation: 'e',
    suggestion: 'sg',
    severity: sev,
    confidence: 1,
    nodeIds: ['n1'],
    evidence: {},
  }
}

describe('resolveActiveLocalThread', () => {
  it('uses strongest when no remembered id', () => {
    const r = resolveActiveLocalThread([F('top', 3), F('alt', 1)], null)
    expect(r).toEqual({ activeFindingId: 'top', chosenOverridesStrongest: false })
  })

  it('uses strongest when remembered id is unknown', () => {
    const r = resolveActiveLocalThread([F('top', 3), F('alt', 1)], 'ghost')
    expect(r).toEqual({ activeFindingId: 'top', chosenOverridesStrongest: false })
  })

  it('uses remembered when valid and not strongest', () => {
    const r = resolveActiveLocalThread([F('top', 3), F('alt', 1)], 'alt')
    expect(r).toEqual({ activeFindingId: 'alt', chosenOverridesStrongest: true })
  })

  it('uses strongest when remembered equals strongest', () => {
    const r = resolveActiveLocalThread([F('top', 3), F('alt', 1)], 'top')
    expect(r).toEqual({ activeFindingId: 'top', chosenOverridesStrongest: false })
  })

  it('returns null for empty findings', () => {
    expect(resolveActiveLocalThread([], 'x')).toBeNull()
  })
})

describe('shouldSuppressSelectedNodeTriageContinuityCue', () => {
  it('suppresses when chosen thread differs from triage primary finding', () => {
    expect(
      shouldSuppressSelectedNodeTriageContinuityCue({
        chosenThreadOverridesStrongest: true,
        activeLocalFindingId: 'b',
        triagePrimaryFindingId: 'a',
      }),
    ).toBe(true)
  })

  it('does not suppress when aligned or default', () => {
    expect(
      shouldSuppressSelectedNodeTriageContinuityCue({
        chosenThreadOverridesStrongest: true,
        activeLocalFindingId: 'a',
        triagePrimaryFindingId: 'a',
      }),
    ).toBe(false)
    expect(
      shouldSuppressSelectedNodeTriageContinuityCue({
        chosenThreadOverridesStrongest: false,
        activeLocalFindingId: 'b',
        triagePrimaryFindingId: 'a',
      }),
    ).toBe(false)
  })
})
