import { afterEach, describe, expect, it, vi } from 'vitest'
import { ANALYZE_SELECTED_NODE_ANCHOR_ID } from './analyzeWayfindingAnchors'
import {
  scrollAnalyzeSelectedNodeDetailIntoView,
  scrollAnalyzeSelectedNodeDetailIntoViewWithRetry,
} from './analyzeSelectedNodeNav'

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

describe('scrollAnalyzeSelectedNodeDetailIntoView', () => {
  it('returns null when anchor is absent', () => {
    expect(scrollAnalyzeSelectedNodeDetailIntoView()).toBeNull()
  })

  it('scrolls and focuses the selected-node anchor when present', () => {
    const el = document.createElement('div')
    el.id = ANALYZE_SELECTED_NODE_ANCHOR_ID
    el.tabIndex = -1
    const scrollIntoView = vi.fn()
    el.scrollIntoView = scrollIntoView
    document.body.appendChild(el)
    const out = scrollAnalyzeSelectedNodeDetailIntoView()
    expect(out).toBe(el)
    expect(scrollIntoView).toHaveBeenCalled()
  })
})

describe('scrollAnalyzeSelectedNodeDetailIntoViewWithRetry', () => {
  it('scrolls once the anchor appears after rAF scheduling', () => {
    const raf = vi.fn((cb: FrameRequestCallback) => {
      cb(0)
      return 0
    })
    vi.stubGlobal('requestAnimationFrame', raf)
    const el = document.createElement('div')
    el.id = ANALYZE_SELECTED_NODE_ANCHOR_ID
    el.tabIndex = -1
    const scrollIntoView = vi.fn()
    el.scrollIntoView = scrollIntoView
    document.body.appendChild(el)
    scrollAnalyzeSelectedNodeDetailIntoViewWithRetry({ maxAttempts: 4 })
    expect(scrollIntoView).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
