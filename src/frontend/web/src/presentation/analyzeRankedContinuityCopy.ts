import { withReopenedSuffix } from './reopenedContinuityCopy'

/** Saved `?analysis=…` load vs a run from plan text in this tab — sibling to `ComparePairHandoffOrigin`. */
export type AnalyzeRankedHandoffOrigin = 'link' | 'session'

export type AnalyzeRankedPivotLabelOpts = {
  /** Phase 142: opened Ranked from the graph issue band’s secondary CTA — ties list to in-graph issue. */
  fromGraphIssueBand?: boolean
  /** Phase 143: how many findings cite the selected node when pivoting from graph band (for cluster-aware thread copy). */
  graphPivotLocalCitationCount?: number
  /** Phase 144: opened a non-strongest local write-up from the graph band picker. */
  graphPivotFromIssueBandNonPrimary?: boolean
}

/** Graph-pivot ranked band — uses shared **`withReopenedSuffix`** (Phase 135). Phase 142–143: graph-band + multi-citation handoff. */
export function analyzeRankedPivotThreadLabel(origin: AnalyzeRankedHandoffOrigin, opts?: AnalyzeRankedPivotLabelOpts): string {
  if (opts?.fromGraphIssueBand) {
    const n = opts.graphPivotLocalCitationCount ?? 1
    if (n >= 2) {
      if (opts.graphPivotFromIssueBandNonPrimary) {
        const core = 'Chosen · write-up'
        return origin === 'link' ? withReopenedSuffix(core) : core
      }
      const core = `Strongest · ${n} cites · write-up`
      return origin === 'link' ? withReopenedSuffix(core) : core
    }
    const core = 'Thread · write-up'
    return origin === 'link' ? withReopenedSuffix(core) : core
  }
  return origin === 'link' ? withReopenedSuffix('From plan') : 'From plan'
}

/** Phase 143–144: short arrival status when Ranked opens from graph issue band (single vs cluster vs non-primary pick). */
export function analyzeRankedGraphBandArrivalCue(
  localCitationCount: number,
  opts?: { openedNonPrimary?: boolean },
): string {
  if (localCitationCount >= 2) {
    if (opts?.openedNonPrimary) {
      return `Chosen row — strongest still listed.`
    }
    return `Strongest row — ${localCitationCount} findings cite this node.`
  }
  return 'Full write-up for this thread.'
}

/** When the analysis was restored from a link and the graph pivot band is not active yet. */
export const ANALYZE_RANKED_BAND_RESTORED_HINT = withReopenedSuffix('Ranked')
