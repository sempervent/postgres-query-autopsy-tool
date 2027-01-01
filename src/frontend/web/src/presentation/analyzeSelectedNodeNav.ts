import { flashMovementArrivalCue } from './analyzeMovementArrivalCue'
import { ANALYZE_SELECTED_NODE_ANCHOR_ID } from './analyzeWayfindingAnchors'
import { scrollIntoViewOptionsForUser } from './motionPreferences'

/**
 * Phase 152 — scroll + focus the Selected node detail anchor (graph band primary action).
 * Mirrors the plan-band / Ranked helpers so arrival behavior stays predictable.
 */
export function scrollAnalyzeSelectedNodeDetailIntoView(): HTMLElement | null {
  const el = document.getElementById(ANALYZE_SELECTED_NODE_ANCHOR_ID)
  if (!(el instanceof HTMLElement)) return null
  if (typeof el.scrollIntoView === 'function') {
    el.scrollIntoView(scrollIntoViewOptionsForUser({ block: 'start', inline: 'nearest' }))
  }
  try {
    el.focus({ preventScroll: true })
  } catch {
    /* ignore focus errors in odd embeds */
  }
  flashMovementArrivalCue(el)
  return el
}

export type ScrollAnalyzeSelectedNodeDetailRetryOpts = {
  maxAttempts?: number
}

/**
 * Phase 156 — after revealing workspace columns, the selected-node anchor can mount late.
 */
export function scrollAnalyzeSelectedNodeDetailIntoViewWithRetry(opts?: ScrollAnalyzeSelectedNodeDetailRetryOpts): void {
  const maxAttempts = opts?.maxAttempts ?? 16
  let attempts = 0
  const run = () => {
    attempts += 1
    const el = scrollAnalyzeSelectedNodeDetailIntoView()
    if (el) return
    if (attempts < maxAttempts) requestAnimationFrame(run)
  }
  requestAnimationFrame(() => requestAnimationFrame(run))
}
