import { flashMovementArrivalCue } from './analyzeMovementArrivalCue'
import { ANALYZE_PLAN_ISSUE_BAND_ANCHOR_ID } from './analyzeWayfindingAnchors'
import { scrollIntoViewOptionsForUser } from './motionPreferences'

/** When the issue band has not mounted yet, keep the user in the graph workspace. */
const ANALYZE_PLAN_GRAPH_FRAME_SELECTOR = '.pqat-graphFrame'

export type ScrollAnalyzePlanIssueBandOpts = {
  block?: 'start' | 'nearest' | 'center'
}

/**
 * Phase 152 — single scroll (+ focus when the issue band exists) path for the live plan thread / graph issue band.
 * Falls back to the graph frame when the anchor is absent (e.g. no node selected yet — Phase **153** keeps the anchor mounted whenever a node is selected).
 */
export function scrollAnalyzePlanIssueBandIntoView(opts?: ScrollAnalyzePlanIssueBandOpts): HTMLElement | null {
  const block = opts?.block ?? 'nearest'
  const host = document.getElementById(ANALYZE_PLAN_ISSUE_BAND_ANCHOR_ID)
  if (host instanceof HTMLElement) {
    if (typeof host.scrollIntoView === 'function') {
      host.scrollIntoView(scrollIntoViewOptionsForUser({ block, inline: 'nearest' }))
    }
    try {
      host.focus({ preventScroll: true })
    } catch {
      /* ignore focus errors in odd embeds */
    }
    flashMovementArrivalCue(host)
    return host
  }
  const frame = document.querySelector(ANALYZE_PLAN_GRAPH_FRAME_SELECTOR)
  if (frame instanceof HTMLElement) {
    if (typeof frame.scrollIntoView === 'function') {
      frame.scrollIntoView(scrollIntoViewOptionsForUser({ block, inline: 'nearest' }))
    }
    flashMovementArrivalCue(frame)
    return frame
  }
  return null
}

export type ScrollAnalyzePlanIssueBandRetryOpts = ScrollAnalyzePlanIssueBandOpts & {
  maxAttempts?: number
}

/**
 * After layout toggles (e.g. workspace revealed), the issue band may mount on a later frame — retry like Ranked region nav.
 */
export function scrollAnalyzePlanIssueBandIntoViewWithRetry(opts?: ScrollAnalyzePlanIssueBandRetryOpts): void {
  const maxAttempts = opts?.maxAttempts ?? 16
  const block = opts?.block ?? 'nearest'
  let attempts = 0
  const run = () => {
    attempts += 1
    const anchor = document.getElementById(ANALYZE_PLAN_ISSUE_BAND_ANCHOR_ID)
    if (anchor instanceof HTMLElement) {
      if (typeof anchor.scrollIntoView === 'function') {
        anchor.scrollIntoView(scrollIntoViewOptionsForUser({ block, inline: 'nearest' }))
      }
      try {
        anchor.focus({ preventScroll: true })
      } catch {
        /* ignore */
      }
      flashMovementArrivalCue(anchor)
      return
    }
    const frame = document.querySelector(ANALYZE_PLAN_GRAPH_FRAME_SELECTOR)
    if (frame instanceof HTMLElement) {
      if (typeof frame.scrollIntoView === 'function') {
        frame.scrollIntoView(scrollIntoViewOptionsForUser({ block, inline: 'nearest' }))
      }
    }
    if (attempts < maxAttempts) requestAnimationFrame(run)
  }
  requestAnimationFrame(() => requestAnimationFrame(run))
}
