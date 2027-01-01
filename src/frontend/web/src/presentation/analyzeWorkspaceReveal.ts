/**
 * Phase 156 — shared reveal for workspace + Selected node columns before scrolling
 * to detail anchors (graph issue band → metrics / readout).
 */

export type AnalyzeWorkspaceColumnVisibility = {
  workspace: boolean
  selectedNode: boolean
}

export type AnalyzeWorkspaceLayoutApi = {
  setVisibility: (key: 'workspace' | 'selectedNode', visible: boolean) => void
}

/** Returns true if any column was hidden and is now shown. */
export function revealWorkspaceAndSelectedForDetail(opts: {
  layoutApi: AnalyzeWorkspaceLayoutApi
  visibility: AnalyzeWorkspaceColumnVisibility
}): boolean {
  let changed = false
  if (!opts.visibility.workspace) {
    opts.layoutApi.setVisibility('workspace', true)
    changed = true
  }
  if (!opts.visibility.selectedNode) {
    opts.layoutApi.setVisibility('selectedNode', true)
    changed = true
  }
  return changed
}

/** Two rAFs so lifted columns mount before DOM queries (matches plan / Ranked reveal paths). */
export function afterAnalyzeWorkspaceColumnReveal(run: () => void): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(run)
  })
}
