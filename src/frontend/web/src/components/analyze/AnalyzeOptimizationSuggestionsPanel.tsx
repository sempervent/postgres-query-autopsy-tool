import { useEffect, useMemo, useRef } from 'react'
import type { AnalyzedPlanNode, OptimizationSuggestion, PlanBottleneckInsight } from '../../api/types'
import {
  firstVirtualRowIndexAlignedWithAnalyzeTriage,
  suggestionAlignsWithAnalyzeTriage,
} from '../../presentation/analyzeOutputGuidance'
import { bottleneckClassShortLabel } from '../../presentation/bottleneckPresentation'
import {
  flattenGroupedSuggestionsForVirtualList,
  normalizeOptimizationSuggestionsForDisplay,
  sortAndGroupSuggestionsForUi,
  suggestionActionLaneLabel,
  suggestionConfidenceShort,
  suggestionFamilyLabel,
  suggestionLeverageTier,
  suggestionPriorityShort,
  suggestionReferenceText,
  suggestionTryNextDuplicatesSummary,
  suggestionVirtualRowEstimateSize,
} from '../../presentation/optimizationSuggestionsPresentation'
import { useCopyFeedback } from '../../presentation/useCopyFeedback'
import { VirtualizedListColumn, VIRTUAL_LIST_THRESHOLD, type VirtualizedListColumnHandle } from '../VirtualizedListColumn'

const SUGGEST_VIRTUAL_THRESHOLD = Math.max(12, VIRTUAL_LIST_THRESHOLD - 24)

function SuggestionCardBody(props: {
  s: OptimizationSuggestion
  expanded: boolean
  setExpandedOptimizationId: (id: string | null) => void
  jumpToNodeId: (id: string) => void
  byId: Map<string, AnalyzedPlanNode>
  nodeLabel: (n: AnalyzedPlanNode) => string
  bottleneckByInsightId: Map<string, PlanBottleneckInsight>
  isTopLeverageCard: boolean
  /** Evidence-aligned with summary “Start here” (finding link, focus node, or shared target nodes). */
  alignsWithStartHere: boolean
  /** Phase 149: hide Start-here alignment chip when summary triage is demoted vs graph local thread. */
  showStartHereTriageCue?: boolean
  /** Single card: first list row that matches triage for scroll-into-view / browser tests. */
  isTriageScrollTarget?: boolean
  analysisId?: string | null
  copySuggestion: ReturnType<typeof useCopyFeedback>
}) {
  const {
    s,
    expanded,
    setExpandedOptimizationId,
    jumpToNodeId,
    byId,
    nodeLabel,
    bottleneckByInsightId,
    isTopLeverageCard,
    alignsWithStartHere,
    showStartHereTriageCue = true,
    isTriageScrollTarget = false,
    analysisId,
    copySuggestion,
  } = props
  const linkedBottleneckId = (s.relatedBottleneckInsightIds ?? [])[0]
  const linkedBottleneck = linkedBottleneckId ? bottleneckByInsightId.get(linkedBottleneckId) : undefined
  const bottleneckFocusNodeId = linkedBottleneck?.nodeIds?.[0]
  const target = (s.targetNodeIds ?? [])[0]
  const derivedTargetLabel = target && byId.get(target) ? nodeLabel(byId.get(target)!) : target
  const focusLabel = (s.targetDisplayLabel ?? derivedTargetLabel ?? target)?.trim() || 'node'
  const nextAction = s.recommendedNextAction ?? s.summary
  const why = s.whyItMatters ?? s.rationale
  const tryDup = suggestionTryNextDuplicatesSummary(s.summary, nextAction)
  const priChipClass =
    suggestionLeverageTier(s.priority) === 'lead' ? 'pqat-chip pqat-chip--suggestionMeta pqat-chip--leverageLead' : 'pqat-chip pqat-chip--suggestionMeta'

  return (
    <div
      className={`pqat-listRow pqat-listRow--suggestion pqat-suggestionCardBody pqat-workspaceReveal${isTopLeverageCard ? ' pqat-suggestionCard--topLead' : ''}`}
      data-testid={isTriageScrollTarget ? 'analyze-suggestion-card-triage-aligned' : undefined}
    >
      {s.isGroupedCluster ? (
        <div className="pqat-suggestionGroupedBadge" title="Merged from multiple overlapping findings">
          Combined suggestion
        </div>
      ) : null}
      {isTopLeverageCard ? (
        <div className="pqat-suggestionCardBody__leadKicker">Lead experiment</div>
      ) : null}
      {alignsWithStartHere && showStartHereTriageCue ? (
        <div
          className="pqat-triageSuggestionCue pqat-triageSuggestionCue--dense"
          data-testid="analyze-suggestion-triage-match"
          title="Same evidence thread as primary triage"
        >
          Matches primary
        </div>
      ) : null}
      <div className="pqat-guidedSuggestion pqat-guidedSuggestion--compact">
        <div className="pqat-suggestionCardBody__title">{s.title}</div>
        <div className="pqat-suggestionFamilyHint pqat-suggestionFamilyHint--dense" title="Grouped with similar suggestions when the list is long">
          {suggestionFamilyLabel(s.suggestionFamily)} · {suggestionActionLaneLabel(s.category)}
        </div>
        <div className="pqat-suggestionCardBody__chipRow">
          <span className={priChipClass} title="Leverage vs other cards in this snapshot">
            {suggestionPriorityShort(s.priority)}
          </span>
          <span className="pqat-chip pqat-chip--suggestionMeta" title="Evidence strength">
            {suggestionConfidenceShort(s.confidence)}
          </span>
          {bottleneckFocusNodeId && linkedBottleneck ? (
            <button
              type="button"
              className="pqat-chip pqat-chip--suggestionMeta"
              title="Open the ranked bottleneck anchor in the plan graph"
              aria-label={`Jump to bottleneck rank ${linkedBottleneck.rank} in plan`}
              onClick={() => jumpToNodeId(bottleneckFocusNodeId)}
              style={{ cursor: 'pointer' }}
            >
              #{linkedBottleneck.rank} · {bottleneckClassShortLabel(linkedBottleneck.bottleneckClass)}
            </button>
          ) : null}
        </div>
        {!tryDup ? (
          <div className="pqat-signalLine pqat-signalLine--tryFirst pqat-signalLine--suggestionDense">
            <span className="pqat-signalLine__label">Next</span>
            <div className="pqat-signalLine__text">{nextAction}</div>
          </div>
        ) : null}
        {tryDup ? (
          <div className="pqat-hint pqat-suggestionCardBody__dupHint">Action matches summary — expand for validation.</div>
        ) : null}
      </div>
      <div className="pqat-suggestionCardBody__actions">
        {target ? (
          <button type="button" className="pqat-btn pqat-btn--sm pqat-btn--primary" onClick={() => jumpToNodeId(target)}>
            Focus {focusLabel}
          </button>
        ) : null}
        <button
          type="button"
          className="pqat-btn pqat-btn--sm pqat-btn--ghost"
          onClick={() => setExpandedOptimizationId(expanded ? null : s.suggestionId)}
        >
          {expanded ? 'Less' : 'Full evidence'}
        </button>
        <button
          type="button"
          className="pqat-btn pqat-btn--sm pqat-btn--ghost"
          data-testid="analyze-suggestion-copy-ticket"
          aria-label={`Copy suggestion summary for ${s.title}`}
          onClick={() => void copySuggestion.copy(suggestionReferenceText(s, analysisId), 'Copied suggestion')}
        >
          Copy for ticket
        </button>
      </div>
      {!expanded ? (
        <details
          className="pqat-details pqat-details--muted pqat-suggestionContextFold pqat-suggestionContextFold--dense"
          data-testid="analyze-suggestion-context-fold"
        >
          <summary className="pqat-suggestionContextFold__summary">Context</summary>
          <div className="pqat-suggestionContextFold__summaryBody">{s.summary}</div>
          <div className="pqat-signalLine pqat-signalLine--suggestionDense">
            <span className="pqat-signalLine__label">Why</span>
            <div className="pqat-signalLine__text pqat-signalLine__text--muted">{why}</div>
          </div>
          {linkedBottleneck ? (
            <div className="pqat-signalLine pqat-signalLine--suggestionDense" aria-label="Linked bottleneck">
              <span className="pqat-signalLine__label">Bottleneck</span>
              <div className="pqat-signalLine__text pqat-signalLine__text--muted">
                #{linkedBottleneck.rank} · {bottleneckClassShortLabel(linkedBottleneck.bottleneckClass)} — {linkedBottleneck.headline}
              </div>
            </div>
          ) : null}
          {s.validationSteps?.length ? (
            <div className="pqat-suggestionContextFold__validate">
              <b>Validate · </b>
              {s.validationSteps[0]}
              {s.validationSteps.length > 1 ? ` (+${s.validationSteps.length - 1} more)` : ''}
            </div>
          ) : null}
        </details>
      ) : null}
      {expanded ? (
        <div className="pqat-suggestionFullEvidence" data-testid="analyze-suggestion-full-evidence">
          <div className="pqat-signalLine pqat-signalLine--suggestionDense pqat-suggestionFullEvidence__first">
            <span className="pqat-signalLine__label">Rationale</span>
            <div className="pqat-signalLine__text pqat-signalLine__text--muted">{s.rationale}</div>
          </div>
          {s.details ? (
            <div className="pqat-signalLine pqat-signalLine--suggestionDense">
              <span className="pqat-signalLine__label">Details</span>
              <div className="pqat-signalLine__text pqat-signalLine__text--muted pqat-suggestionFullEvidence__preWrap">{s.details}</div>
            </div>
          ) : null}
          {s.cautions?.length ? (
            <div className="pqat-suggestionFullEvidence__block">
              <div className="pqat-suggestionFullEvidence__blockLbl">Cautions</div>
              <ul className="pqat-suggestionFullEvidence__list">
                {s.cautions.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {s.validationSteps?.length ? (
            <div className="pqat-suggestionFullEvidence__block">
              <div className="pqat-suggestionFullEvidence__blockLbl">Validate</div>
              <ul className="pqat-suggestionFullEvidence__list">
                {s.validationSteps.map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function AnalyzeOptimizationSuggestionsPanel(props: {
  sortedOptimizationSuggestions: OptimizationSuggestion[]
  expandedOptimizationId: string | null
  setExpandedOptimizationId: (id: string | null) => void
  jumpToNodeId: (id: string) => void
  byId: Map<string, AnalyzedPlanNode>
  nodeLabel: (n: AnalyzedPlanNode) => string
  bottlenecks?: PlanBottleneckInsight[] | null
  /** Phase 84: included in “Copy for ticket” payload when present. */
  analysisId?: string | null
  /** Finding id from triage when takeaway is finding-driven (Phase 110). */
  primaryTriageFindingId?: string | null
  /** Start-here focus node (inspect-step or top finding anchor). */
  triageFocusNodeId?: string | null
  /** Node ids on the primary ranked finding (overlap with suggestion targets). */
  primaryFindingNodeIds?: readonly string[] | null
  /** Phase 138: graph selection active — frame this band as depth, not a second primary story. */
  compactBandIntro?: boolean
  /** Phase 149: suppress misleading “Aligned with Start here” when global triage is demoted. */
  summaryTriageDemoted?: boolean
}) {
  const {
    sortedOptimizationSuggestions,
    expandedOptimizationId,
    setExpandedOptimizationId,
    jumpToNodeId,
    byId,
    nodeLabel,
    bottlenecks,
    analysisId,
    primaryTriageFindingId,
    triageFocusNodeId,
    primaryFindingNodeIds,
    compactBandIntro = false,
    summaryTriageDemoted = false,
  } = props

  const copySuggestion = useCopyFeedback()

  const bottleneckByInsightId = useMemo(() => {
    const m = new Map<string, PlanBottleneckInsight>()
    for (const b of bottlenecks ?? []) m.set(b.insightId, b)
    return m
  }, [bottlenecks])

  const normalized = useMemo(
    () => normalizeOptimizationSuggestionsForDisplay(sortedOptimizationSuggestions),
    [sortedOptimizationSuggestions],
  )
  const groups = useMemo(() => sortAndGroupSuggestionsForUi(normalized), [normalized])
  const virtualRows = useMemo(() => flattenGroupedSuggestionsForVirtualList(groups), [groups])
  const topLeverageId = useMemo(() => {
    for (const g of groups) {
      for (const s of g.items) {
        if (suggestionLeverageTier(s.priority) === 'lead') return s.suggestionId
      }
    }
    return normalized[0]?.suggestionId ?? null
  }, [groups, normalized])
  const useVirtual = virtualRows.length >= SUGGEST_VIRTUAL_THRESHOLD

  const triageSuggestionCtx = useMemo(
    () => ({
      primaryFindingId: primaryTriageFindingId,
      triageFocusNodeId,
      primaryFindingNodeIds,
    }),
    [primaryTriageFindingId, triageFocusNodeId, primaryFindingNodeIds],
  )

  const triageAlignedRowIndex = useMemo(
    () => firstVirtualRowIndexAlignedWithAnalyzeTriage(virtualRows, triageSuggestionCtx),
    [virtualRows, triageSuggestionCtx],
  )

  const triageScrollTargetSuggestionId = useMemo(() => {
    if (triageAlignedRowIndex < 0) return null
    const row = virtualRows[triageAlignedRowIndex]
    return row?.kind === 'card' ? row.suggestion.suggestionId : null
  }, [virtualRows, triageAlignedRowIndex])

  const alignedVirtualIndex = useMemo(() => {
    if (!useVirtual) return -1
    return triageAlignedRowIndex
  }, [useVirtual, triageAlignedRowIndex])

  const alignedSuggestionIdKey = triageScrollTargetSuggestionId ?? ''

  const suggestionListRef = useRef<VirtualizedListColumnHandle>(null)

  useEffect(() => {
    if (alignedVirtualIndex < 0) return
    const id = window.requestAnimationFrame(() => {
      suggestionListRef.current?.scrollToIndex(alignedVirtualIndex, { align: 'center' })
    })
    return () => window.cancelAnimationFrame(id)
  }, [alignedVirtualIndex, alignedSuggestionIdKey, sortedOptimizationSuggestions.length])

  if (!sortedOptimizationSuggestions.length) {
    return (
      <section
        className="pqat-panel pqat-panel--detail pqat-panel--lowerDepth"
        data-pqat-panel-depth="lower"
        style={{ marginBottom: 12, minWidth: 0 }}
        aria-label="Optimization suggestions"
        data-testid="analyze-optimization-suggestions-panel"
      >
        <div className="pqat-eyebrow">Next steps</div>
        <h2 style={{ marginTop: 0 }}>Optimization suggestions</h2>
        <p className="pqat-hint" style={{ marginBottom: 0 }}>
          No suggestions — unremarkable under thresholds or missing timing/buffers. Re-run with ANALYZE, BUFFERS if the plan was text-only.
        </p>
      </section>
    )
  }

  function renderSuggestionCard(s: OptimizationSuggestion) {
    const expanded = expandedOptimizationId === s.suggestionId
    const alignsWithStartHere = suggestionAlignsWithAnalyzeTriage(s, triageSuggestionCtx)
    const isTriageScrollTarget = Boolean(triageScrollTargetSuggestionId && s.suggestionId === triageScrollTargetSuggestionId)
    const showStartHereTriageCue = !summaryTriageDemoted && !compactBandIntro
    return (
      <SuggestionCardBody
        key={s.suggestionId}
        s={s}
        expanded={expanded}
        setExpandedOptimizationId={setExpandedOptimizationId}
        jumpToNodeId={jumpToNodeId}
        byId={byId}
        nodeLabel={nodeLabel}
        bottleneckByInsightId={bottleneckByInsightId}
        isTopLeverageCard={topLeverageId !== null && s.suggestionId === topLeverageId}
        alignsWithStartHere={alignsWithStartHere}
        showStartHereTriageCue={showStartHereTriageCue}
        isTriageScrollTarget={isTriageScrollTarget}
        analysisId={analysisId}
        copySuggestion={copySuggestion}
      />
    )
  }

  const suggestionListBody = useVirtual ? (
    <VirtualizedListColumn
      ref={suggestionListRef}
      count={virtualRows.length}
      estimateSize={suggestionVirtualRowEstimateSize(virtualRows[0]!)}
      getItemSize={(i) => suggestionVirtualRowEstimateSize(virtualRows[i]!)}
      maxHeight="min(520px, 55vh)"
      scrollContainerTestId="analyze-suggestions-virtual-scroller"
      aria-label="Optimization suggestions (scroll for more)"
    >
      {(i) => {
        const row = virtualRows[i]!
        if (row.kind === 'header') {
          return (
            <div
              key={row.key}
              className="pqat-suggestionVirtualHeader"
              style={{
                fontSize: '0.75rem',
                fontWeight: 750,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: 'var(--text-secondary)',
                padding: '6px 2px 4px',
              }}
            >
              {row.label}
            </div>
          )
        }
        return renderSuggestionCard(row.suggestion)
      }}
    </VirtualizedListColumn>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {groups.map((g) => (
        <div key={g.familyKey}>
          {g.familyLabel ? (
            <div
              style={{
                fontSize: '0.75rem',
                fontWeight: 750,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: 'var(--text-secondary)',
                marginBottom: 8,
              }}
            >
              {g.familyLabel}
            </div>
          ) : null}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {g.items.map((s) => renderSuggestionCard(s))}
          </div>
        </div>
      ))}
    </div>
  )

  return (
    <section
      className={`pqat-panel pqat-panel--detail pqat-panel--lowerDepth${compactBandIntro ? ' pqat-optimizationPanel--depthBand pqat-optimizationPanel--stageQuiet' : ''}`}
      data-pqat-panel-depth="lower"
      style={{ marginBottom: 12, minWidth: 0 }}
      aria-label="Optimization suggestions"
      data-testid="analyze-optimization-suggestions-panel"
      data-pqat-suggestions-summary-demoted={summaryTriageDemoted ? '1' : '0'}
      data-pqat-suggestions-stage={compactBandIntro ? 'supporting' : 'default'}
      data-pqat-suggestions-thread-defer={compactBandIntro ? '1' : '0'}
    >
      {copySuggestion.status ? (
        <div className="pqat-hint" role="status" aria-live="polite" aria-atomic="true" style={{ marginBottom: 8 }}>
          {copySuggestion.status}
        </div>
      ) : null}
      {compactBandIntro ? (
        <details
          className="pqat-details pqat-details--muted pqat-suggestionsThreadDefer"
          data-testid="analyze-suggestions-thread-defer"
        >
          <summary className="pqat-suggestionsThreadDefer__summary">
            <span className="pqat-suggestionsThreadDefer__label">Experiments</span>
            <span className="pqat-suggestionsThreadDefer__count">{normalized.length}</span>
            <span className="pqat-srOnly"> — optimization suggestions</span>
          </summary>
          <div className="pqat-suggestionsThreadDefer__body">{suggestionListBody}</div>
        </details>
      ) : (
        <>
          <div className="pqat-eyebrow">Next steps</div>
          <h2 style={{ marginTop: 0 }}>Optimization suggestions</h2>
          <p className="pqat-hint pqat-hint--tight" style={{ marginBottom: 12 }} data-testid="analyze-optimization-suggestions-intro">
            Priority order · expand for validation and cautions.
          </p>
          {suggestionListBody}
        </>
      )}
    </section>
  )
}
