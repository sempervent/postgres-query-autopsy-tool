import { describe, expect, it, vi } from 'vitest'
import { afterAnalyzeWorkspaceColumnReveal, revealWorkspaceAndSelectedForDetail } from './analyzeWorkspaceReveal'

describe('revealWorkspaceAndSelectedForDetail', () => {
  it('returns false and does not call setVisibility when both columns already visible', () => {
    const setVisibility = vi.fn()
    const changed = revealWorkspaceAndSelectedForDetail({
      layoutApi: { setVisibility },
      visibility: { workspace: true, selectedNode: true },
    })
    expect(changed).toBe(false)
    expect(setVisibility).not.toHaveBeenCalled()
  })

  it('reveals hidden columns and returns true', () => {
    const setVisibility = vi.fn()
    const changed = revealWorkspaceAndSelectedForDetail({
      layoutApi: { setVisibility },
      visibility: { workspace: false, selectedNode: false },
    })
    expect(changed).toBe(true)
    expect(setVisibility).toHaveBeenCalledWith('workspace', true)
    expect(setVisibility).toHaveBeenCalledWith('selectedNode', true)
  })
})

describe('afterAnalyzeWorkspaceColumnReveal', () => {
  it('runs the callback after two requestAnimationFrame ticks', () => {
    const run = vi.fn()
    const raf = vi.fn((cb: FrameRequestCallback) => {
      cb(0)
      return 0
    })
    vi.stubGlobal('requestAnimationFrame', raf)
    afterAnalyzeWorkspaceColumnReveal(run)
    expect(raf).toHaveBeenCalledTimes(2)
    expect(run).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })
})
