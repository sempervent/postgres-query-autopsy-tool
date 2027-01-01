import type { AnalysisFinding } from '../api/types'
import { inspectNextFromFinding } from './graphIssueInspectNext'

const MAX_TITLE = 96
const MAX_WHY = 150

function truncateOneLine(s: string, max: number): string {
  const t = s.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return `${t.slice(0, Math.max(0, max - 1))}…`
}

/** First clause of summary for a calmer “why it matters” line (no raw rule ids). */
export function firstWhyClause(summary: string | null | undefined): string {
  const t = (summary ?? '').replace(/\s+/g, ' ').trim()
  if (!t) return ''
  const cut = t.search(/[.!?](\s|$)/)
  if (cut > 20 && cut <= MAX_WHY) return t.slice(0, cut + 1).trim()
  return truncateOneLine(t, MAX_WHY)
}

/**
 * Strongest local finding for the graph selection (same ordering as `rankedFindingsForNode`).
 * Phase 137: drives the in-graph issue band so users read the problem before the shelf.
 */
export type GraphNodeIssueSummaryModel = {
  severity: number
  problemTitle: string
  whyMatters: string
  inspectActionLine: string
  inspectSupportLine: string
  /**
   * Phase 143: compact second signal when multiple findings cite this node — not a list, just awareness.
   */
  secondaryLocalCue: string | null
}

function secondaryLocalCueFromFindings(findingsOrdered: AnalysisFinding[]): string | null {
  if (findingsOrdered.length < 2) return null
  const t2 = truncateOneLine(findingsOrdered[1]!.title, 68)
  if (findingsOrdered.length === 2) return `Also watch · ${t2}`
  return `Also watch · ${t2} · +${findingsOrdered.length - 2} more cite this node`
}

export function buildGraphNodeIssueSummary(
  findingsOrdered: AnalysisFinding[],
  options?: { investigationActive?: boolean },
): GraphNodeIssueSummaryModel | null {
  const top = findingsOrdered[0]
  if (!top) return null
  const why = firstWhyClause(top.summary)
  const { actionLine, supportLine } = inspectNextFromFinding(top, {
    investigationActive: Boolean(options?.investigationActive),
  })
  return {
    severity: top.severity,
    problemTitle: truncateOneLine(top.title, MAX_TITLE),
    whyMatters: why || truncateOneLine(top.summary || top.title, MAX_WHY),
    inspectActionLine: actionLine,
    inspectSupportLine: supportLine,
    secondaryLocalCue: secondaryLocalCueFromFindings(findingsOrdered),
  }
}
