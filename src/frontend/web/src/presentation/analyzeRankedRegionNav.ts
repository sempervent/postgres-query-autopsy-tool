import { flashMovementArrivalCue } from './analyzeMovementArrivalCue'
import { ANALYZE_RANKED_FINDINGS_ANCHOR_ID } from './analyzeWayfindingAnchors'
import { scrollIntoViewOptionsForUser } from './motionPreferences'

export type ScrollAnalyzeRankedRegionOpts = {
  block?: 'start' | 'nearest' | 'center'
}

export type ScrollAnalyzeRankedRegionRetryOpts = ScrollAnalyzeRankedRegionOpts & {
  maxAttempts?: number
  /** Runs once the Ranked root is found and scrolled into view. */
  onArrived?: (el: HTMLElement) => void
}

/**
 * Phase 151 — single scroll + focus path for the Ranked findings region (skip link, demoted jumps, page helpers).
 * Returns the element when present so callers can chain (e.g. row focus after React state updates).
 */
export function scrollAnalyzeRankedRegionIntoView(opts?: ScrollAnalyzeRankedRegionOpts): HTMLElement | null {
  const el = document.getElementById(ANALYZE_RANKED_FINDINGS_ANCHOR_ID)
  if (!(el instanceof HTMLElement)) return null
  const block = opts?.block ?? 'start'
  if (typeof el.scrollIntoView === 'function') {
    el.scrollIntoView(scrollIntoViewOptionsForUser({ block, inline: 'nearest' }))
  }
  try {
    el.focus({ preventScroll: true })
  } catch {
    /* ignore focus errors in odd embeds */
  }
  flashMovementArrivalCue(el)
  return el
}

/**
 * Phase 152 — after revealing the Findings column or lazy-mounting Ranked, the anchor may appear a few frames late.
 * Uses the same scroll/focus semantics as {@link scrollAnalyzeRankedRegionIntoView} on each attempt.
 */
export function scrollAnalyzeRankedRegionIntoViewWithRetry(opts?: ScrollAnalyzeRankedRegionRetryOpts): void {
  const maxAttempts = opts?.maxAttempts ?? 16
  const onArrived = opts?.onArrived
  const block = opts?.block ?? 'start'
  let attempts = 0
  const run = () => {
    attempts += 1
    const el = scrollAnalyzeRankedRegionIntoView({ block })
    if (el) {
      onArrived?.(el)
      return
    }
    if (attempts < maxAttempts) requestAnimationFrame(run)
  }
  requestAnimationFrame(() => requestAnimationFrame(run))
}
