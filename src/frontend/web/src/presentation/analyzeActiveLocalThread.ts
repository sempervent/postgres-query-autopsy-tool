import type { AnalysisFinding } from '../api/types'

/**
 * Phase 146: single active local evidence thread for a selected node — strongest-ranked citation
 * unless the user has a valid remembered graph-band write-up pick (canvas session).
 */
export type ActiveLocalThread = {
  activeFindingId: string
  /** Remembered pick is a different finding than the strongest local citation. */
  chosenOverridesStrongest: boolean
}

/**
 * @param findings Ranked local citations for the node (strongest first — see `rankedFindingsForNode`).
 * @param rememberedFindingId Optional graph-band session pick; ignored if not in `findings`.
 */
export function resolveActiveLocalThread(
  findings: AnalysisFinding[],
  rememberedFindingId: string | null | undefined,
): ActiveLocalThread | null {
  if (!findings.length) return null
  const strongestId = findings[0]!.findingId
  const remembered = rememberedFindingId?.trim() || null
  const valid = Boolean(remembered && findings.some((f) => f.findingId === remembered))
  const activeFindingId = valid ? remembered! : strongestId
  const chosenOverridesStrongest = valid && activeFindingId !== strongestId
  return { activeFindingId, chosenOverridesStrongest }
}

/**
 * Phase 147: suppress “Same focus as Start here” in Selected node when the user’s graph local thread
 * is a different finding than summary triage’s primary finding.
 * Phase 148: same predicate folds the summary **Start here** hero and drives calmer plan-briefing hint
 * in **`AnalyzeSummaryCard`** (global triage vs active local thread).
 * Phase 149: **`AnalyzePage`** memo **`summaryTriageDemoted`** uses the same predicate for Ranked wayfinding,
 * optimization suggestions, and related selected-node cues.
 * Phase 150: same flag drives compact cross-layer jumps (summary ↔ plan issue band ↔ Ranked) without changing the predicate.
 */
export function shouldSuppressSelectedNodeTriageContinuityCue(opts: {
  chosenThreadOverridesStrongest: boolean
  activeLocalFindingId: string | null | undefined
  triagePrimaryFindingId: string | null | undefined
}): boolean {
  const { chosenThreadOverridesStrongest, activeLocalFindingId, triagePrimaryFindingId } = opts
  return Boolean(
    chosenThreadOverridesStrongest &&
      activeLocalFindingId &&
      triagePrimaryFindingId &&
      activeLocalFindingId !== triagePrimaryFindingId,
  )
}
