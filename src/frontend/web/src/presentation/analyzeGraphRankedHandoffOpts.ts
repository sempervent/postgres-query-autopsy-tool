/** Options passed when opening Ranked from the graph issue band or workspace shelf (Phase 142–144). */
export type AnalyzeGraphRankedHandoffOpts = {
  fromGraphIssueBand?: boolean
  graphPivotLocalCitationCount?: number
  /** Phase 144: user chose a write-up other than the strongest local citation from the graph band picker. */
  graphPivotFromIssueBandNonPrimary?: boolean
}
