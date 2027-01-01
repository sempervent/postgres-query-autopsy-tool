import type { AnalysisFinding } from '../api/types'

/**
 * Phase 147: when the user follows a non-strongest local write-up, surface that finding first in the
 * guide rail “Top findings” skim without hiding global ranked context.
 */
export function orderedFindingsForRailTopPreview(
  filteredFindings: AnalysisFinding[],
  activeLocalFindingId: string | null | undefined,
  chosenThreadOverridesStrongest: boolean,
  limit = 4,
): AnalysisFinding[] {
  if (!chosenThreadOverridesStrongest || !activeLocalFindingId?.trim()) {
    return filteredFindings.slice(0, limit)
  }
  const hit = filteredFindings.find((f) => f.findingId === activeLocalFindingId)
  if (!hit) return filteredFindings.slice(0, limit)
  const rest = filteredFindings.filter((f) => f.findingId !== activeLocalFindingId)
  return [hit, ...rest].slice(0, limit)
}
