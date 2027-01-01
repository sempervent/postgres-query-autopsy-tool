import { afterEach, describe, expect, it, vi } from 'vitest'
import { ANALYZE_PLAN_ISSUE_BAND_ANCHOR_ID } from './analyzeWayfindingAnchors'
import { scrollAnalyzePlanIssueBandIntoView, scrollAnalyzePlanIssueBandIntoViewWithRetry } from './analyzePlanBandNav'

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('scrollAnalyzePlanIssueBandIntoView', () => {
  it('returns null when neither anchor nor graph frame exists', () => {
    expect(scrollAnalyzePlanIssueBandIntoView()).toBeNull()
  })

  it('scrolls and focuses the issue band anchor when present', () => {
    const el = document.createElement('section')
    el.id = ANALYZE_PLAN_ISSUE_BAND_ANCHOR_ID
    el.tabIndex = -1
    const scrollIntoView = vi.fn()
    el.scrollIntoView = scrollIntoView
    document.body.appendChild(el)
    const out = scrollAnalyzePlanIssueBandIntoView({ block: 'nearest' })
    expect(out).toBe(el)
    expect(scrollIntoView).toHaveBeenCalled()
  })

  it('Phase 154: applies a short-lived movement arrival cue on the issue band anchor', () => {
    vi.useFakeTimers()
    const el = document.createElement('section')
    el.id = ANALYZE_PLAN_ISSUE_BAND_ANCHOR_ID
    el.tabIndex = -1
    el.scrollIntoView = vi.fn()
    document.body.appendChild(el)
    scrollAnalyzePlanIssueBandIntoView({ block: 'nearest' })
    expect(el.classList.contains('pqat-movementArrivalCue')).toBe(true)
    vi.advanceTimersByTime(2100)
    expect(el.classList.contains('pqat-movementArrivalCue')).toBe(false)
    vi.useRealTimers()
  })

  it('falls back to the graph frame when the anchor is absent', () => {
    const frame = document.createElement('div')
    frame.className = 'pqat-graphFrame'
    const scrollIntoView = vi.fn()
    frame.scrollIntoView = scrollIntoView
    document.body.appendChild(frame)
    const out = scrollAnalyzePlanIssueBandIntoView()
    expect(out).toBe(frame)
    expect(scrollIntoView).toHaveBeenCalled()
  })
})

describe('scrollAnalyzePlanIssueBandIntoViewWithRetry', () => {
  it('scrolls the issue band after the initial rAF chain when the anchor is present', async () => {
    const anchor = document.createElement('section')
    anchor.id = ANALYZE_PLAN_ISSUE_BAND_ANCHOR_ID
    anchor.tabIndex = -1
    const scrollIntoView = vi.fn()
    anchor.scrollIntoView = scrollIntoView
    document.body.appendChild(anchor)
    scrollAnalyzePlanIssueBandIntoViewWithRetry({ maxAttempts: 12 })
    await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalled(), { timeout: 3000 })
  })
})
