import { useEffect, useId, useState } from 'react'
import type { AnalysisFinding } from '../../api/types'
import { buildGraphNodeIssueSummary } from '../../presentation/graphNodeIssueSummaryPresentation'
import { ANALYZE_PLAN_ISSUE_BAND_ANCHOR_ID } from '../../presentation/analyzeWayfindingAnchors'
import type { AnalyzeGraphRankedHandoffOpts } from '../../presentation/analyzeGraphRankedHandoffOpts'
import { severityChipClass, severityLabel } from '../../presentation/localEvidencePresentation'

function truncateTitle(s: string, max: number) {
  const t = s.trim()
  if (t.length <= max) return t
  return `${t.slice(0, Math.max(0, max - 1))}…`
}

/**
 * Phase 137–138: primary in-band readout under the graph — issue, impact, concrete inspect next + optional scroll to detail.
 * Phase 144: when several findings cite the node, one compact Write-up control (select + Open) keeps strongest as default.
 * Phase 145: canvas session remembers the selected write-up per node; chosen path is visible without extra panels.
 */
export function AnalyzeGraphIssueSummary(props: {
  findingsForSelectedNode: AnalysisFinding[]
  /** Plain operator label for the region subtitle (no internal ids). */
  operatorLabel: string | null
  /** Scroll/focus the Selected node band (timings, I/O, workers). */
  onOpenSelectedDetail?: () => void
  /** Phase 141: intentional graph investigation — tighter inspect copy + decisive next actions. */
  graphInvestigationActive?: boolean
  /** Open a local finding in Ranked (scroll/highlight). Phase 144: optional non-primary pick from graph band. */
  onOpenRankedTopFinding?: (findingId: string, opts?: AnalyzeGraphRankedHandoffOpts) => void
  /**
   * Phase 145: last write-up findingId chosen for this node (canvas investigation only — parent passes `undefined` off canvas).
   */
  sessionRankedFindingId?: string | null
  /** Phase 145: persist write-up pick for this node when the user changes the select or opens Ranked. */
  onSessionRankedFindingPick?: (findingId: string) => void
}) {
  const {
    findingsForSelectedNode,
    operatorLabel,
    onOpenSelectedDetail,
    graphInvestigationActive = false,
    onOpenRankedTopFinding,
    sessionRankedFindingId = null,
    onSessionRankedFindingPick,
  } = props
  const titleId = useId()
  const rankedSelectId = useId()
  const model = buildGraphNodeIssueSummary(findingsForSelectedNode, { investigationActive: graphInvestigationActive })
  const topFindingId = findingsForSelectedNode[0]?.findingId
  const localCount = findingsForSelectedNode.length
  const rankedCtaLabel = localCount >= 2 ? 'Strongest write-up' : 'Open write-up'
  const multiRankedPick = Boolean(graphInvestigationActive && localCount >= 2 && onOpenRankedTopFinding && topFindingId)

  const [rankedPickId, setRankedPickId] = useState(topFindingId ?? '')
  const findingsKey = findingsForSelectedNode.map((f) => f.findingId).join('\n')

  useEffect(() => {
    const top = findingsForSelectedNode[0]?.findingId ?? ''
    const remembered = sessionRankedFindingId
    const valid = Boolean(remembered && findingsForSelectedNode.some((f) => f.findingId === remembered))
    setRankedPickId(valid ? remembered! : top)
  }, [findingsKey, sessionRankedFindingId, findingsForSelectedNode])

  if (findingsForSelectedNode.length === 0) {
    return (
      <section
        id={ANALYZE_PLAN_ISSUE_BAND_ANCHOR_ID}
        tabIndex={-1}
        className="pqat-graphIssueSummary pqat-graphIssueSummary--empty"
        data-testid="analyze-graph-issue-summary"
        aria-labelledby={titleId}
      >
        <div className="pqat-graphIssueSummary__eyebrow" id={titleId}>
          Issue
        </div>
        <p className="pqat-graphIssueSummary__emptyBody">
          No citations for this operator{operatorLabel ? ` (${operatorLabel})` : ''}.
        </p>
      </section>
    )
  }

  /** Phase 153: never omit the anchor — neutral band when the model is unexpectedly absent (defensive; keeps wayfinding trustworthy). */
  if (!model) {
    return (
      <section
        id={ANALYZE_PLAN_ISSUE_BAND_ANCHOR_ID}
        tabIndex={-1}
        className="pqat-graphIssueSummary pqat-graphIssueSummary--neutralBand"
        data-testid="analyze-graph-issue-summary"
        data-pqat-graph-issue-band="neutral"
        aria-labelledby={titleId}
      >
        <div className="pqat-graphIssueSummary__eyebrow" id={titleId}>
          Live thread
        </div>
        <p className="pqat-graphIssueSummary__neutralBody pqat-hint pqat-hint--tight">
          {operatorLabel ? `${operatorLabel} · ` : ''}No headline — use graph or Ranked.
        </p>
      </section>
    )
  }

  const bandClass =
    `pqat-graphIssueSummary pqat-graphIssueSummary--primaryBand${graphInvestigationActive ? ' pqat-graphIssueSummary--investigation' : ''}`

  const chosenIsNonStrongest = Boolean(topFindingId && rankedPickId && rankedPickId !== topFindingId && localCount >= 2)

  const openRankedFromBand = (findingId: string) => {
    if (!onOpenRankedTopFinding) return
    onSessionRankedFindingPick?.(findingId)
    const strongestId = findingsForSelectedNode[0]?.findingId
    const nonPrimary = Boolean(strongestId && findingId !== strongestId && localCount >= 2)
    onOpenRankedTopFinding(findingId, {
      fromGraphIssueBand: true,
      graphPivotLocalCitationCount: localCount,
      graphPivotFromIssueBandNonPrimary: nonPrimary,
    })
  }

  return (
    <section
      id={ANALYZE_PLAN_ISSUE_BAND_ANCHOR_ID}
      tabIndex={-1}
      className={bandClass}
      data-testid="analyze-graph-issue-summary"
      aria-labelledby={titleId}
    >
      <div
        className="pqat-graphIssueSummary__eyebrow"
        id={titleId}
        data-pqat-graph-issue-band-eyebrow={graphInvestigationActive ? 'liveThread' : 'issueScan'}
      >
        {graphInvestigationActive ? 'Live thread' : 'Issue'}
      </div>
      {operatorLabel ? (
        <p className="pqat-graphIssueSummary__context pqat-hint pqat-hint--tight">{operatorLabel}</p>
      ) : null}
      <div className="pqat-graphIssueSummary__problem">
        <span className={severityChipClass(model.severity)}>{severityLabel(model.severity)}</span>
        <span className="pqat-graphIssueSummary__title">{model.problemTitle}</span>
      </div>
      {graphInvestigationActive ? (
        <details
          className="pqat-details pqat-details--muted pqat-graphIssueSummary__whyFold"
          data-testid="analyze-graph-issue-why-fold"
        >
          <summary className="pqat-graphIssueSummary__whyFoldSummary">Issue detail</summary>
          <p className="pqat-graphIssueSummary__whyInline pqat-hint pqat-hint--tight" data-testid="analyze-graph-issue-why-inline">
            {model.whyMatters}
          </p>
          {model.secondaryLocalCue ? (
            <p className="pqat-graphIssueSummary__alsoCue pqat-hint pqat-hint--tight" data-testid="analyze-graph-issue-secondary-cue">
              {model.secondaryLocalCue}
              {localCount >= 2 ? (chosenIsNonStrongest ? ' · Other write-ups below.' : ' · More write-ups below.') : ''}
            </p>
          ) : null}
          <p className="pqat-graphIssueSummary__whyFoldSupport pqat-hint pqat-hint--tight">{model.inspectSupportLine}</p>
        </details>
      ) : (
        <p className="pqat-graphIssueSummary__why">Why: {model.whyMatters}</p>
      )}
      <div className="pqat-graphIssueSummary__inspect">
        <div className="pqat-graphIssueSummary__inspectLabel">
          {graphInvestigationActive ? 'Next' : 'Inspect'}
        </div>
        <p className="pqat-graphIssueSummary__inspectAction">{model.inspectActionLine}</p>
        {!graphInvestigationActive ? (
          <p className="pqat-graphIssueSummary__inspectSupport pqat-hint pqat-hint--tight">{model.inspectSupportLine}</p>
        ) : null}
        {graphInvestigationActive && (onOpenSelectedDetail || (onOpenRankedTopFinding && topFindingId)) ? (
          <div className="pqat-graphIssueSummary__actionRow" role="group" aria-label="Next steps for this operator">
            {onOpenSelectedDetail ? (
              <button
                type="button"
                className="pqat-btn pqat-btn--sm pqat-btn--primary pqat-graphIssueSummary__detailBtn"
                data-testid="analyze-graph-issue-open-selected-detail"
                onClick={() => onOpenSelectedDetail()}
              >
                Metrics
              </button>
            ) : null}
            {onOpenRankedTopFinding && topFindingId ? (
              multiRankedPick ? (
                <div
                  className="pqat-graphIssueSummary__rankedBranch"
                  data-testid="analyze-graph-issue-ranked-branch"
                  role="group"
                  aria-label="Open a ranked write-up for this operator"
                >
                  <label className="pqat-graphIssueSummary__rankedBranchLabel" htmlFor={rankedSelectId}>
                    Write-up
                  </label>
                  {chosenIsNonStrongest ? (
                    <p
                      className="pqat-graphIssueSummary__chosenPathCue pqat-hint pqat-hint--tight"
                      data-testid="analyze-graph-issue-chosen-path-cue"
                    >
                      Non-strongest pick · order unchanged.
                    </p>
                  ) : null}
                  <div className="pqat-graphIssueSummary__rankedBranchRow">
                    <select
                      id={rankedSelectId}
                      className="pqat-input pqat-graphIssueSummary__rankedSelect"
                      data-testid="analyze-graph-issue-ranked-writeup-select"
                      value={rankedPickId}
                      onChange={(e) => {
                        const id = e.target.value
                        setRankedPickId(id)
                        onSessionRankedFindingPick?.(id)
                      }}
                    >
                      {findingsForSelectedNode.map((f, i) => (
                        <option key={f.findingId} value={f.findingId}>
                          {i === 0 ? `Strongest · ${truncateTitle(f.title, 52)}` : truncateTitle(f.title, 64)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="pqat-btn pqat-btn--sm pqat-btn--ghost pqat-graphIssueSummary__rankedOpenBtn"
                      data-testid="analyze-graph-issue-open-ranked-top"
                      aria-label={
                        chosenIsNonStrongest
                          ? 'Open chosen local write-up in Ranked list'
                          : 'Open selected write-up in Ranked list'
                      }
                      onClick={() => openRankedFromBand(rankedPickId)}
                    >
                      {chosenIsNonStrongest ? 'Open chosen' : 'Open'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="pqat-btn pqat-btn--sm pqat-btn--ghost pqat-graphIssueSummary__rankedBtn"
                  data-testid="analyze-graph-issue-open-ranked-top"
                  onClick={() => openRankedFromBand(topFindingId)}
                >
                  {rankedCtaLabel}
                </button>
              )
            ) : null}
          </div>
        ) : onOpenSelectedDetail ? (
          <button
            type="button"
            className="pqat-btn pqat-btn--sm pqat-btn--primary pqat-graphIssueSummary__detailBtn"
            data-testid="analyze-graph-issue-open-selected-detail"
            onClick={() => onOpenSelectedDetail()}
          >
            Metrics & I/O
          </button>
        ) : null}
      </div>
    </section>
  )
}
