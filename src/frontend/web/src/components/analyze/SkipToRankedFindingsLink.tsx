import {
  ANALYZE_RANKED_FINDINGS_ANCHOR_ID,
  ANALYZE_RANKED_FINDINGS_HEADING_ID,
} from '../../presentation/analyzeWayfindingAnchors'
import { scrollAnalyzeRankedRegionIntoViewWithRetry } from '../../presentation/analyzeRankedRegionNav'

export { ANALYZE_RANKED_FINDINGS_ANCHOR_ID, ANALYZE_RANKED_FINDINGS_HEADING_ID }

/**
 * Keyboard/skip navigation: after local evidence, jump to the Ranked findings list without hunting.
 * Visually hidden until focused (standard skip-link pattern).
 * Phase 127: explicit scroll + focus on the Ranked region (not browser-hash-only).
 * Phase 151–152: uses **`scrollAnalyzeRankedRegionIntoViewWithRetry`** for parity with other Ranked jumps (lazy column mount).
 */
export function SkipToRankedFindingsLink(props: { visible: boolean; /** Phase 165: active graph thread — skip link is the staged handoff to deep Ranked evidence. */ threadStaged?: boolean }) {
  const { visible, threadStaged = false } = props
  if (!visible) return null
  return (
    <nav className="pqat-planEvidenceShortcuts" aria-label="Plan shortcuts">
      <a
        href={`#${ANALYZE_RANKED_FINDINGS_ANCHOR_ID}`}
        className="pqat-skipToRanked"
        data-pqat-skip-ranked-thread-staged={threadStaged ? '1' : undefined}
        data-testid="analyze-skip-to-ranked-findings"
        onClick={(e) => {
          e.preventDefault()
          scrollAnalyzeRankedRegionIntoViewWithRetry({ block: 'start', maxAttempts: 12 })
        }}
      >
        Skip to Ranked findings
      </a>
    </nav>
  )
}
