import { afterEach, describe, expect, it, vi } from 'vitest'
import { ANALYZE_RANKED_FINDINGS_ANCHOR_ID } from './analyzeWayfindingAnchors'
import { scrollAnalyzeRankedRegionIntoView, scrollAnalyzeRankedRegionIntoViewWithRetry } from './analyzeRankedRegionNav'

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

describe('scrollAnalyzeRankedRegionIntoView', () => {
  it('returns null when Ranked anchor is absent', () => {
    expect(scrollAnalyzeRankedRegionIntoView()).toBeNull()
  })

  it('scrolls into view and focuses the Ranked region when present', () => {
    const el = document.createElement('div')
    el.id = ANALYZE_RANKED_FINDINGS_ANCHOR_ID
    el.tabIndex = -1
    const scrollIntoView = vi.fn()
    el.scrollIntoView = scrollIntoView
    document.body.appendChild(el)
    const out = scrollAnalyzeRankedRegionIntoView({ block: 'center' })
    expect(out).toBe(el)
    expect(scrollIntoView).toHaveBeenCalled()
  })
})

describe('scrollAnalyzeRankedRegionIntoViewWithRetry', () => {
  it('invokes onArrived once the Ranked root is reachable', async () => {
    const el = document.createElement('div')
    el.id = ANALYZE_RANKED_FINDINGS_ANCHOR_ID
    el.tabIndex = -1
    if (typeof el.scrollIntoView !== 'function') {
      el.scrollIntoView = vi.fn()
    }
    document.body.appendChild(el)
    const onArrived = vi.fn()
    scrollAnalyzeRankedRegionIntoViewWithRetry({ block: 'start', maxAttempts: 12, onArrived })
    await vi.waitFor(() => expect(onArrived).toHaveBeenCalledWith(el), { timeout: 3000 })
  })
})
