import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { AnalysisFinding, AnalyzedPlanNode } from '../../api/types'
import { findingAnchorLabel } from '../../presentation/nodeLabels'
import { joinSideContextLineForNode } from '../../presentation/joinPainHints'
import { findingReferenceText } from '../../presentation/nodeReferences'
import { scrollIntoViewOptionsForUser } from '../../presentation/motionPreferences'
import type { useCopyFeedback } from '../../presentation/useCopyFeedback'
import { ClickableRow } from '../ClickableRow'
import { ReferenceCopyButton } from '../ReferenceCopyButton'
import { VirtualizedListColumn, VIRTUAL_LIST_THRESHOLD, type VirtualizedListColumnHandle } from '../VirtualizedListColumn'
import { findingConfidenceLabel, severityChipClass, severityLabel } from '../../presentation/localEvidencePresentation'
import { queryRankedFindingRow } from '../../presentation/analyzeEvidenceDom'
import {
  ANALYZE_RANKED_BAND_RESTORED_HINT,
  analyzeRankedGraphBandArrivalCue,
  analyzeRankedPivotThreadLabel,
  type AnalyzeRankedHandoffOrigin,
} from '../../presentation/analyzeRankedContinuityCopy'
import { ANALYZE_RANKED_FINDINGS_ANCHOR_ID, ANALYZE_RANKED_FINDINGS_HEADING_ID } from '../../presentation/analyzeWayfindingAnchors'
import {
  rankedFindingsPanelH2Text,
  rankedFindingsPanelHeadingMode,
} from '../../presentation/analyzeRankedSurfacePresentation'

export function AnalyzeFindingsPanel(props: {
  findingSearch: string
  setFindingSearch: (v: string) => void
  minSeverity: number
  setMinSeverity: (v: number) => void
  filteredFindings: AnalysisFinding[]
  selectedNodeId: string | null
  /** Matches summary “Start here” when the takeaway is finding-driven (Phase 108 cascade). */
  primaryTriageFindingId?: string | null
  /** After explicit open from plan band / detail — scroll + brief row emphasis. */
  graphPivotFindingId?: string | null
  jumpToNodeId: (id: string) => void
  byId: Map<string, AnalyzedPlanNode>
  copyFinding: ReturnType<typeof useCopyFeedback>
  analysisId?: string | null
  /** Saved `?analysis=` load vs run from plan text in this tab (Phase 134). */
  rankedHandoffOrigin?: AnalyzeRankedHandoffOrigin
  /** Fires once when the graph-pivot row receives real focus after open-from-plan (Phase 128). */
  onGraphPivotFocusArrived?: () => void
  /** Phase 138: shorter intro when a graph node is selected — Ranked is depth, not a parallel storyline. */
  rankedDepthLayout?: boolean
  /** Phase 139: drop intro paragraph when graph selection owns the headline — less parallel prose. */
  rankedSuppressIntro?: boolean
  /** Phase 142: Ranked opened from graph issue band — distinct continuity thread label. */
  graphPivotFromIssueBand?: boolean
  /** Phase 143: findings citing selected node when pivot opened from graph band (cluster-aware copy). */
  graphPivotLocalCitationCount?: number
  /** Phase 144: graph band opened a non-strongest local write-up (picker). */
  graphPivotFromIssueBandNonPrimary?: boolean
  /** Phase 149: summary Start here folded — light wayfinding to Ranked for full write-ups. */
  summaryTriageDemoted?: boolean
  /** Phase 150: one explicit jump into Ranked for the active local thread when summary is demoted. */
  onJumpRankedForActiveThread?: () => void
  /** Phase 155–156: active local investigation — quiet return to the plan issue band (same helper as summary “Live thread”; graph or text tree). */
  onReturnToLiveThread?: () => void
}) {
  const {
    findingSearch,
    setFindingSearch,
    minSeverity,
    setMinSeverity,
    filteredFindings,
    selectedNodeId,
    primaryTriageFindingId,
    graphPivotFindingId,
    jumpToNodeId,
    byId,
    copyFinding,
    analysisId,
    rankedHandoffOrigin = 'session',
    onGraphPivotFocusArrived,
    rankedDepthLayout = false,
    rankedSuppressIntro = false,
    graphPivotFromIssueBand = false,
    graphPivotLocalCitationCount = 0,
    graphPivotFromIssueBandNonPrimary = false,
    summaryTriageDemoted = false,
    onJumpRankedForActiveThread,
    onReturnToLiveThread,
  } = props

  const rankedArrivalCueId = useId()
  const rankedContinuityId = useId()
  const rankedRestoredBandHintId = useId()
  const [showRankedArrivalCue, setShowRankedArrivalCue] = useState(false)
  const rankedArrivalCueTimerRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null)

  const signalRankedArrivalFromPlan = useCallback(() => {
    onGraphPivotFocusArrived?.()
    setShowRankedArrivalCue(true)
    if (rankedArrivalCueTimerRef.current != null) {
      window.clearTimeout(rankedArrivalCueTimerRef.current)
    }
    rankedArrivalCueTimerRef.current = window.setTimeout(() => {
      setShowRankedArrivalCue(false)
      rankedArrivalCueTimerRef.current = null
    }, 2800)
  }, [onGraphPivotFocusArrived])

  useEffect(() => {
    return () => {
      if (rankedArrivalCueTimerRef.current != null) window.clearTimeout(rankedArrivalCueTimerRef.current)
    }
  }, [])

  const useVirtual = filteredFindings.length >= VIRTUAL_LIST_THRESHOLD
  const virtualListRef = useRef<VirtualizedListColumnHandle>(null)

  const filteredFindingIdsKey = filteredFindings.map((f) => f.findingId).join('\n')

  function scrollFindingRowIntoView(findingId: string, onAfterScroll?: () => void) {
    const id = window.requestAnimationFrame(() => {
      if (useVirtual) {
        const idx = filteredFindings.findIndex((f) => f.findingId === findingId)
        if (idx >= 0) {
          virtualListRef.current?.scrollToIndex(idx, { align: 'center' }, onAfterScroll)
          return
        }
        onAfterScroll?.()
        return
      }
      const root = document.getElementById(ANALYZE_RANKED_FINDINGS_ANCHOR_ID)
      if (!root) {
        onAfterScroll?.()
        return
      }
      const el = queryRankedFindingRow(root, findingId)
      if (el instanceof HTMLElement && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView(scrollIntoViewOptionsForUser({ block: 'center', inline: 'nearest' }))
      }
      onAfterScroll?.()
    })
    return () => window.cancelAnimationFrame(id)
  }

  useEffect(() => {
    if (!primaryTriageFindingId) return
    if (!filteredFindings.some((f) => f.findingId === primaryTriageFindingId)) return
    return scrollFindingRowIntoView(primaryTriageFindingId)
  }, [primaryTriageFindingId, filteredFindingIdsKey, useVirtual])

  useEffect(() => {
    if (!graphPivotFindingId) return
    if (!filteredFindings.some((f) => f.findingId === graphPivotFindingId)) return
    const fid = graphPivotFindingId
    let cancelled = false

    const tryFocusPivot = (): boolean => {
      const root = document.getElementById(ANALYZE_RANKED_FINDINGS_ANCHOR_ID)
      if (!root) return false
      const row = queryRankedFindingRow(root, fid)
      if (!row) return false
      row.focus({ preventScroll: true })
      return document.activeElement === row
    }

    /** Short rAF chain if the row mounts a frame late (virtual measurement, layout). */
    const focusWithRafRetries = (remaining: number) => {
      if (cancelled) return
      if (tryFocusPivot()) {
        signalRankedArrivalFromPlan()
        return
      }
      if (remaining <= 0) return
      requestAnimationFrame(() => focusWithRafRetries(remaining - 1))
    }

    const cleanupScroll = scrollFindingRowIntoView(fid, () => {
      if (cancelled) return
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (cancelled) return
          if (tryFocusPivot()) {
            signalRankedArrivalFromPlan()
            return
          }
          focusWithRafRetries(useVirtual ? 14 : 8)
        })
      })
    })

    return () => {
      cancelled = true
      cleanupScroll()
    }
  }, [graphPivotFindingId, filteredFindingIdsKey, useVirtual, signalRankedArrivalFromPlan])

  function renderFindingRow(f: AnalysisFinding) {
    const anchorId = (f.nodeIds ?? [])[0]
    const triagePrimary = Boolean(primaryTriageFindingId && f.findingId === primaryTriageFindingId)
    const graphPivot = Boolean(graphPivotFindingId && f.findingId === graphPivotFindingId)
    const pivotAriaTail = graphPivot
      ? `${analyzeRankedPivotThreadLabel(rankedHandoffOrigin, {
          fromGraphIssueBand: graphPivotFromIssueBand,
          graphPivotLocalCitationCount: graphPivotFromIssueBand ? graphPivotLocalCitationCount : undefined,
          graphPivotFromIssueBandNonPrimary: graphPivotFromIssueBand ? graphPivotFromIssueBandNonPrimary : undefined,
        })}.`
      : null
    const graphPivotTier =
      graphPivot && graphPivotFromIssueBand && graphPivotLocalCitationCount >= 2
        ? graphPivotFromIssueBandNonPrimary
          ? 'alternate'
          : 'strongest'
        : undefined
    return (
      <ClickableRow
        key={f.findingId}
        className={`pqat-listRow pqat-rankedFindingRow${triagePrimary ? ' pqat-listRow--triagePrimary' : ''}${graphPivot ? ' pqat-listRow--graphPivot' : ''}`}
        selectedEmphasis="accent-bar"
        selected={!!anchorId && anchorId === selectedNodeId}
        data-finding-id={f.findingId}
        data-pqat-graph-pivot-from-issue-band={graphPivot && graphPivotFromIssueBand ? '1' : undefined}
        data-pqat-graph-pivot-tier={graphPivotTier}
        aria-label={graphPivot ? `Finding: ${f.title}. ${pivotAriaTail}` : `Finding: ${f.title}`}
        onActivate={() => {
          const target = anchorId
          if (target) jumpToNodeId(target)
        }}
        style={{
          color: 'var(--text-h)',
        }}
      >
        <div className="pqat-rankedFindingRow__anchorLine">
          <span className="pqat-rankedFindingRow__anchorMain">
            {triagePrimary ? <span className="pqat-triagePrimaryCue pqat-triagePrimaryCue--dense">Matches summary</span> : null}
            <span className="pqat-rankedFindingRow__anchorMono">{findingAnchorLabel(anchorId, byId as any)}</span>
          </span>
          <ReferenceCopyButton
            aria-label="Copy finding reference"
            onCopy={() => {
              if (!anchorId) return
              copyFinding.copy(
                findingReferenceText(anchorId, byId, f.title, analysisId ? { analysisId } : undefined),
                'Copied finding reference',
              )
            }}
          />
        </div>
        {(() => {
          if (!anchorId) return null
          const n = byId.get(anchorId) ?? null
          const side = joinSideContextLineForNode(n)
          if (!side) return null
          return <div className="pqat-rankedFindingRow__joinCtx">{side}</div>
        })()}
        <div className="pqat-rankedFindingRow__titleLine">
          <span className={severityChipClass(f.severity)}>{severityLabel(f.severity)}</span>
          <span className="pqat-rankedFindingRow__title">{f.title}</span>
          <span className="pqat-rankedFindingRow__conf" title="Confidence">
            {findingConfidenceLabel(f.confidence)}
          </span>
        </div>
        <div className="pqat-rankedFindingRow__rule" aria-label={`${f.ruleId} · ${String(f.category)}`}>
          {f.ruleId} · {String(f.category)}
        </div>
        <details
          className="pqat-details pqat-details--muted pqat-rankedFindingWriteup"
          data-testid="analyze-ranked-finding-writeup"
        >
          <summary className="pqat-rankedFindingWriteup__summary">Write-up</summary>
          <div className="pqat-rankedFindingWriteup__lead">{f.summary}</div>
          <div className="pqat-rankedFindingWriteup__explanation">{f.explanation}</div>
          <div className="pqat-rankedFindingWriteup__suggestion">
            <span className="pqat-rankedFindingWriteup__suggestionLbl">Suggestion</span>
            <span className="pqat-rankedFindingWriteup__suggestionText">{f.suggestion}</span>
          </div>
        </details>
      </ClickableRow>
    )
  }

  /** Arrival status sits below the heading; thread hint is on the region’s aria-describedby when pivoting (Phase 133). */
  const headingDescribedBy = showRankedArrivalCue ? rankedArrivalCueId : undefined

  const showPivotContinuity = Boolean(graphPivotFindingId)
  const showRankedRestoredBandHint = rankedHandoffOrigin === 'link' && !showPivotContinuity
  const rankedRootDescribedBy = showRankedRestoredBandHint ? rankedRestoredBandHintId : undefined
  const rankedHeadingText = rankedFindingsPanelH2Text({ rankedDepthLayout, graphPivotFindingId })
  const rankedHeadingMode = rankedFindingsPanelHeadingMode({ rankedDepthLayout, graphPivotFindingId })

  return (
    <div
      id={ANALYZE_RANKED_FINDINGS_ANCHOR_ID}
      className={`pqat-panel pqat-panel--detail pqat-panel--lowerDepth pqat-rankedFindingsPanel${showRankedArrivalCue ? ' pqat-rankedFindingsPanel--arrivalCue' : ''}${showPivotContinuity ? ' pqat-rankedFindingsPanel--pivotContinuity' : ''}${rankedDepthLayout ? ' pqat-rankedFindingsPanel--depthBand' : ''}${rankedSuppressIntro ? ' pqat-rankedFindingsPanel--graphQuiet pqat-rankedFindingsPanel--stageQuiet' : ''}`}
      data-pqat-ranked-stage={rankedSuppressIntro ? 'supporting' : 'default'}
      data-pqat-ranked-thread-staged={rankedSuppressIntro && rankedDepthLayout ? '1' : '0'}
      data-pqat-panel-depth="lower"
      style={{ minWidth: 0 }}
      aria-labelledby={ANALYZE_RANKED_FINDINGS_HEADING_ID}
      aria-describedby={rankedRootDescribedBy}
      data-pqat-ranked-heading-mode={rankedHeadingMode}
      tabIndex={-1}
    >
      {showPivotContinuity ? (
        <div
          data-testid="analyze-visual-ranked-continuation-contract"
          className="pqat-rankedContinuationContract"
          role="region"
          aria-labelledby={ANALYZE_RANKED_FINDINGS_HEADING_ID}
          aria-describedby={rankedContinuityId}
        >
          <div className={`pqat-rankedFindingsPanel__head${onReturnToLiveThread ? ' pqat-rankedFindingsPanel__head--split' : ''}`}>
            <div className="pqat-rankedFindingsPanel__headCluster">
              <span
                className={`pqat-rankedThreadHint${graphPivotFromIssueBand ? ' pqat-rankedThreadHint--graphIssueThread' : ''}`}
                id={rankedContinuityId}
                data-testid="analyze-ranked-handoff-hint"
                data-pqat-ranked-handoff-origin={rankedHandoffOrigin}
              >
                {analyzeRankedPivotThreadLabel(rankedHandoffOrigin, {
                  fromGraphIssueBand: graphPivotFromIssueBand,
                  graphPivotLocalCitationCount: graphPivotFromIssueBand ? graphPivotLocalCitationCount : undefined,
                  graphPivotFromIssueBandNonPrimary: graphPivotFromIssueBand ? graphPivotFromIssueBandNonPrimary : undefined,
                })}
              </span>
            </div>
            {onReturnToLiveThread ? (
              <button
                type="button"
                className="pqat-btn pqat-btn--sm pqat-btn--ghost pqat-movementReturnBtn"
                data-testid="analyze-ranked-return-live-thread"
                aria-label="Return to live plan thread"
                onClick={() => onReturnToLiveThread()}
              >
                Live thread
              </button>
            ) : null}
          </div>
          <h2 id={ANALYZE_RANKED_FINDINGS_HEADING_ID} aria-describedby={headingDescribedBy}>
            {rankedHeadingText}
          </h2>
        </div>
      ) : (
        <>
          <div className={`pqat-rankedFindingsPanel__head${onReturnToLiveThread ? ' pqat-rankedFindingsPanel__head--split' : ''}`}>
            <div className="pqat-rankedFindingsPanel__headCluster">
              {showRankedRestoredBandHint ? (
                <span
                  id={rankedRestoredBandHintId}
                  className="pqat-rankedThreadHint"
                  data-testid="analyze-ranked-restored-hint"
                  data-pqat-ranked-handoff-origin="link"
                >
                  {ANALYZE_RANKED_BAND_RESTORED_HINT}
                </span>
              ) : null}
            </div>
            {onReturnToLiveThread ? (
              <button
                type="button"
                className="pqat-btn pqat-btn--sm pqat-btn--ghost pqat-movementReturnBtn"
                data-testid="analyze-ranked-return-live-thread"
                aria-label="Return to live plan thread"
                onClick={() => onReturnToLiveThread()}
              >
                Live thread
              </button>
            ) : null}
          </div>
          <h2 id={ANALYZE_RANKED_FINDINGS_HEADING_ID} aria-describedby={headingDescribedBy}>
            {rankedHeadingText}
          </h2>
        </>
      )}
      {showRankedArrivalCue ? (
        <div
          id={rankedArrivalCueId}
          className="pqat-rankedArrivalCue"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {graphPivotFromIssueBand
            ? analyzeRankedGraphBandArrivalCue(Math.max(1, graphPivotLocalCitationCount), {
                openedNonPrimary: graphPivotFromIssueBandNonPrimary,
              })
            : 'Matching row below.'}
        </div>
      ) : null}
      {summaryTriageDemoted && rankedSuppressIntro && !showPivotContinuity ? (
        <div
          className="pqat-rankedDemotedWayfind"
          style={{ marginBottom: 10, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}
          data-testid="analyze-ranked-demoted-summary-wayfind"
        >
          <p className="pqat-hint pqat-hint--tight" style={{ margin: 0, flex: '1 1 220px' }}>
            Follows graph thread.
          </p>
          {onJumpRankedForActiveThread ? (
            <button
              type="button"
              className="pqat-btn pqat-btn--sm pqat-btn--ghost"
              data-testid="analyze-ranked-jump-active-writeup"
              onClick={() => onJumpRankedForActiveThread()}
            >
              Open write-up
            </button>
          ) : null}
        </div>
      ) : null}
      {rankedSuppressIntro ? null : (
        <p className="pqat-hint pqat-hint--tight" style={{ marginBottom: 8 }} data-testid="analyze-ranked-findings-intro">
          {rankedDepthLayout ? (
            <>Issue in graph band; full evidence here.</>
          ) : (
            <>Row selects operator · full write-ups.</>
          )}
        </p>
      )}
      {rankedSuppressIntro && rankedDepthLayout ? null : (
        <details className="pqat-details pqat-details--muted" style={{ marginBottom: 12 }}>
          <summary>Rule letters</summary>
          <p className="pqat-hint" style={{ marginTop: 8, marginBottom: 0 }}>
            J/F indexing, R index paths, S bitmap recheck, P chunk+bitmap, Q nested-loop, L hash join, M materialize, K sort.
          </p>
        </details>
      )}
      <div style={{ display: 'flex', gap: 10, marginBottom: 12, alignItems: 'center' }}>
        <input
          className="pqat-input"
          value={findingSearch}
          onChange={(e) => setFindingSearch(e.target.value)}
          placeholder="Search findings…"
          style={{ flex: 1 }}
        />
        <select
          className="pqat-select"
          value={minSeverity}
          onChange={(e) => setMinSeverity(Number(e.target.value))}
          style={{ width: 'auto', minWidth: 120 }}
        >
          <option value={0}>Info+</option>
          <option value={1}>Low+</option>
          <option value={2}>Medium+</option>
          <option value={3}>High+</option>
          <option value={4}>Critical only</option>
        </select>
      </div>

      {useVirtual ? (
        <VirtualizedListColumn
          ref={virtualListRef}
          count={filteredFindings.length}
          estimateSize={106}
          aria-label="Findings list (scroll for more)"
        >
          {(i) => renderFindingRow(filteredFindings[i]!)}
        </VirtualizedListColumn>
      ) : (
        <div className="pqat-rankedFindingList">{filteredFindings.map((f) => renderFindingRow(f))}</div>
      )}
      {useVirtual ? (
        rankedSuppressIntro ? null : (
          <p className="pqat-hint" style={{ marginTop: 10, marginBottom: 0 }}>
            Showing {filteredFindings.length} findings in a scrollable window for responsiveness.
          </p>
        )
      ) : null}
      {copyFinding.status ? (
        <div className="pqat-hint" role="status" aria-live="polite" aria-atomic="true" style={{ marginTop: 10 }}>
          {copyFinding.status}
        </div>
      ) : null}
    </div>
  )
}
