import type { AnalysisFinding } from '../../api/types'
import {
  ariaLabelFullWriteUpInRankedList,
  ariaLabelOpenStrongestInRankedList,
  evidenceNavCopy,
  maxSeverityInFindings,
  severityChipClass,
  severityLabel,
} from '../../presentation/localEvidencePresentation'

/**
 * Compact line when the full `AnalyzeLocalFindingsShelf` already appears in Plan workspace —
 * avoids duplicating preview cards in the selected-node column.
 */
export function AnalyzeLocalFindingsBridge(props: {
  findings: AnalysisFinding[]
  onSeeInRankedList: (findingId: string) => void
  /** Phase 142: graph-primary selected column — shorter cue, less overlap with graph issue band. */
  terse?: boolean
  /** Phase 144: graph band write-up picker handles Ranked choice — avoid duplicate bridge buttons. */
  graphBandHandlesRankedChoice?: boolean
  /** Phase 145: graph band remembers the write-up per node for this analysis session. */
  graphBandRemembersWriteupPick?: boolean
  /** Phase 146: active thread is a non-strongest picked write-up — avoid implying strongest is the live path. */
  chosenThreadOverridesStrongest?: boolean
}) {
  const {
    findings,
    onSeeInRankedList,
    terse = false,
    graphBandHandlesRankedChoice = false,
    graphBandRemembersWriteupPick = false,
    chosenThreadOverridesStrongest = false,
  } = props
  const n = findings.length

  if (n === 0) {
    return (
      <p className="pqat-hint pqat-hint--tight pqat-localEvidenceBridge--empty" data-testid="analyze-local-evidence-bridge-empty" style={{ marginTop: 12 }}>
        Nothing in Ranked cites this operator.
      </p>
    )
  }

  const top = findings[0]!
  const maxSev = maxSeverityInFindings(findings)

  if (n >= 2 && terse && graphBandHandlesRankedChoice) {
    return (
      <div
        className="pqat-localEvidenceBridge pqat-localEvidenceBridge--graphPickerHint"
        data-testid="analyze-local-evidence-bridge"
        role="note"
        aria-label="Open ranked write-ups from the graph band"
      >
        <p
          className="pqat-hint pqat-hint--tight"
          style={{ margin: 0 }}
          data-testid="analyze-local-evidence-bridge-graph-picker-hint"
        >
          {chosenThreadOverridesStrongest ? (
            <>
              {n} citations — <strong>Picked write-up</strong> in graph band (not strongest here).
            </>
          ) : graphBandRemembersWriteupPick ? (
            <>
              {n} citations — pick write-up in graph band; full text in Ranked.
            </>
          ) : (
            <>
              {n} citations — graph band above; full rows in Ranked.
            </>
          )}
        </p>
      </div>
    )
  }

  if (n === 1) {
    return (
      <div
        className="pqat-localEvidenceBridge pqat-localEvidenceBridge--single"
        data-testid="analyze-local-evidence-bridge"
        role="group"
        aria-label="Optional full write-up in Ranked list"
      >
        <p className="pqat-hint pqat-hint--tight" style={{ margin: 0 }}>
          Full write-up in Ranked.
        </p>
        <button
          type="button"
          className="pqat-btn pqat-btn--ghost pqat-btn--sm"
          data-testid="analyze-local-evidence-open-top-in-list"
          aria-label={ariaLabelFullWriteUpInRankedList(top.title)}
          onClick={() => onSeeInRankedList(top.findingId)}
        >
          {evidenceNavCopy.openRankedFinding}
        </button>
      </div>
    )
  }

  return (
    <div
      className="pqat-localEvidenceBridge"
      data-testid="analyze-local-evidence-bridge"
      role="group"
      aria-label="Optional depth in Ranked findings list"
    >
      <div className="pqat-localEvidenceBridge__row">
        <span className={severityChipClass(maxSev)} title="Highest severity among findings citing this operator">
          Up to {severityLabel(maxSev)}
        </span>
        <span className="pqat-localEvidenceBridge__text">
          {terse
            ? `${n} citations — strongest matches graph band.`
            : `${n} citations in Ranked — strongest matches graph band; others one click.`}
        </span>
      </div>
      <div className="pqat-localEvidenceBridge__actions">
        <button
          type="button"
          className="pqat-btn pqat-btn--ghost pqat-btn--sm"
          data-testid="analyze-local-evidence-open-top-in-list"
          aria-label={ariaLabelOpenStrongestInRankedList(top.title)}
          onClick={() => onSeeInRankedList(top.findingId)}
        >
          {evidenceNavCopy.openRankedFinding}
        </button>
      </div>
    </div>
  )
}
