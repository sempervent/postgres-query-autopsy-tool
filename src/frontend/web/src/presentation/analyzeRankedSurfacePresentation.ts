/**
 * Phase 157 — Ranked column heading + surface role hints (full write-up list vs triage list).
 */

export type RankedPanelHeadingMode = 'findings' | 'fullWriteups'

export function rankedFindingsPanelHeadingMode(opts: {
  rankedDepthLayout: boolean
  graphPivotFindingId: string | null | undefined
}): RankedPanelHeadingMode {
  if (opts.graphPivotFindingId || opts.rankedDepthLayout) return 'fullWriteups'
  return 'findings'
}

export function rankedFindingsPanelH2Text(opts: {
  rankedDepthLayout: boolean
  graphPivotFindingId: string | null | undefined
}): string {
  return rankedFindingsPanelHeadingMode(opts) === 'fullWriteups' ? 'Full write-ups' : 'Findings'
}
