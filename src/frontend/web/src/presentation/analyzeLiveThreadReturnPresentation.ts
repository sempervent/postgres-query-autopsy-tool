/**
 * Phase 156 — when Ranked / selected detail should expose “Live thread” return.
 *
 * “Live thread” means the plan issue band for the current selection — the same anchor
 * whether the user reached this state from the graph canvas, text tree, search hits,
 * or deep link. Gated on intentional plan investigation (not idle default root).
 */
export function shouldShowAnalyzeLiveThreadReturn(opts: {
  selectedNodeId: string | null
  userGraphInvestigationActive: boolean
}): boolean {
  return Boolean(opts.selectedNodeId && opts.userGraphInvestigationActive)
}
