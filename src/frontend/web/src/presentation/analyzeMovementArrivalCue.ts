/** Phase 154 — subtle, non-toast confirmation that a movement target received focus. */

const ARRIVAL_CLASS = 'pqat-movementArrivalCue'
const DEFAULT_MS = 2100

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Applies a short-lived visual cue so the destination reads as intentional after scroll/focus.
 * Safe to call on elements that may re-render (class is removed on timeout).
 */
export function flashMovementArrivalCue(el: HTMLElement | null, opts?: { ms?: number }): void {
  if (!el) return
  const ms = prefersReducedMotion() ? Math.min(opts?.ms ?? DEFAULT_MS, 520) : opts?.ms ?? DEFAULT_MS
  el.classList.remove(ARRIVAL_CLASS)
  // Restart animation when re-entering the same destination in quick succession.
  void el.offsetWidth
  el.classList.add(ARRIVAL_CLASS)
  window.setTimeout(() => {
    el.classList.remove(ARRIVAL_CLASS)
  }, ms)
}
