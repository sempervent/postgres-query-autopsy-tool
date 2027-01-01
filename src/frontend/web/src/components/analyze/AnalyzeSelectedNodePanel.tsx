import { lazy, Suspense } from 'react'
import type { AnalysisFinding, AnalyzedPlanNode, OptimizationSuggestion, PlanAnalysisResult } from '../../api/types'
import { joinLabelAndSubtitle } from '../../presentation/nodeLabels'
import { getWorkersFromPlanNode, workerSummaryCue } from '../../presentation/workerPresentation'
import { formatAccessPathSummaryLine, indexInsightsForNodeId } from '../../presentation/indexInsightPresentation'
import { nodeReferenceText } from '../../presentation/nodeReferences'
import { analyzeDeepLinkClipboardPayload, appUrlForPath } from '../../presentation/shareAppUrl'
import {
  analyzeDeepLinkPath,
  buildAnalyzeDeepLinkSearchParams,
  copyArtifactShareToast,
  shareArtifactLinkLabel,
  shareArtifactLinkAriaLabel,
} from '../../presentation/artifactLinks'
import type { AppConfig } from '../../api/types'
import type { useCopyFeedback } from '../../presentation/useCopyFeedback'
import { TechnicalIdCollapsible } from '../TechnicalIdCollapsible'
import { operatorBriefingLine } from '../../presentation/briefingReadoutPresentation'
import { bottleneckClassShortLabel } from '../../presentation/bottleneckPresentation'
import { AnalyzeLocalFindingsBridge } from './AnalyzeLocalFindingsBridge'
import { AnalyzeLocalFindingsShelf } from './AnalyzeLocalFindingsShelf'
import type { AnalyzeGraphRankedHandoffOpts } from '../../presentation/analyzeGraphRankedHandoffOpts'
import { shouldSuppressSelectedNodeTriageContinuityCue } from '../../presentation/analyzeActiveLocalThread'
import { ANALYZE_SELECTED_NODE_ANCHOR_ID } from '../../presentation/analyzeWayfindingAnchors'

const AnalyzeSelectedNodeHeavySections = lazy(() =>
  import('./AnalyzeSelectedNodeHeavySections').then((m) => ({ default: m.AnalyzeSelectedNodeHeavySections })),
)

export function AnalyzeSelectedNodePanel(props: {
  analysis: PlanAnalysisResult
  selectedNode: AnalyzedPlanNode | null
  selectedNodeId: string | null
  byId: Map<string, AnalyzedPlanNode>
  findingsForSelectedNode: AnalysisFinding[]
  relatedOptimizationForSelectedNode: OptimizationSuggestion | null
  appConfig: AppConfig | null
  locationPathname: string
  copyNode: ReturnType<typeof useCopyFeedback>
  copyShareLink: ReturnType<typeof useCopyFeedback>
  nodeLabel: (n: AnalyzedPlanNode) => string
  /** Continuity with summary triage (Phase 109). */
  triageFocusNodeId?: string | null
  triagePrimaryFindingId?: string | null
  /** Included on Copy share link clipboard (Phase 112). */
  shareLinkStartHereHeadline?: string | null
  /** Strongest ranked suggestion globally matches the related card for this node. */
  relatedOptimizationIsTopLeverage?: boolean
  /** Related suggestion aligns with Start here evidence thread (Phase 111). */
  relatedOptimizationAlignsTriage?: boolean
  /** Phase 122: scroll/highlight a finding row in the Ranked list (bridge from selected node). */
  onFocusFindingInList?: (findingId: string, opts?: AnalyzeGraphRankedHandoffOpts) => void
  /** When Plan workspace is also visible, full local shelf lives there — avoid duplicating cards here. */
  localEvidencePrimaryInWorkspace?: boolean
  /** Phase 144: graph band multi-citation picker is active — bridge stays textual, no duplicate Ranked buttons. */
  graphBandHandlesRankedChoice?: boolean
  /** Phase 145: graph band remembers write-up pick per node (canvas session) — bridge can stay quieter on re-branching. */
  graphBandRemembersWriteupPick?: boolean
  /** Phase 146: remembered pick is not the strongest local citation — align bridge copy with the active thread. */
  chosenThreadOverridesStrongest?: boolean
  /** Phase 147: resolved active finding id (same as graph band thread when canvas). */
  activeLocalFindingId?: string | null
  /** Phase 155–156: graph-primary local thread — return to plan issue band (same helper as Ranked / summary; not canvas-only). */
  onReturnToPlanIssueBand?: () => void
  /** Phase 165: active thread — this column is the staged “next” surface after the graph issue band. */
  threadStagePrimaryNext?: boolean
}) {
  const {
    analysis,
    selectedNode,
    selectedNodeId,
    byId,
    findingsForSelectedNode,
    relatedOptimizationForSelectedNode,
    appConfig,
    locationPathname,
    copyNode,
    copyShareLink,
    nodeLabel,
    triageFocusNodeId,
    triagePrimaryFindingId,
    shareLinkStartHereHeadline,
    relatedOptimizationIsTopLeverage = false,
    relatedOptimizationAlignsTriage = false,
    onFocusFindingInList,
    localEvidencePrimaryInWorkspace = false,
    graphBandHandlesRankedChoice = false,
    graphBandRemembersWriteupPick = false,
    chosenThreadOverridesStrongest = false,
    activeLocalFindingId = null,
    onReturnToPlanIssueBand,
    threadStagePrimaryNext = false,
  } = props

  const triageConflictsWithChosenThread = shouldSuppressSelectedNodeTriageContinuityCue({
    chosenThreadOverridesStrongest,
    activeLocalFindingId,
    triagePrimaryFindingId,
  })

  const shareLinkUi = {
    label: shareArtifactLinkLabel(appConfig?.authEnabled ?? false, analysis?.artifactAccess),
    toast: copyArtifactShareToast(appConfig?.authEnabled ?? false, analysis?.artifactAccess),
  }

  return (
    <div
      id={ANALYZE_SELECTED_NODE_ANCHOR_ID}
      tabIndex={-1}
      className={`pqat-panel pqat-panel--detail pqat-panel--lowerDepth pqat-selectedNodePanel${localEvidencePrimaryInWorkspace ? ' pqat-selectedNodePanel--graphPrimary pqat-selectedNodePanel--stageQuiet' : ''}${threadStagePrimaryNext ? ' pqat-selectedNodePanel--threadPrimaryNext' : ''}`}
      data-pqat-selected-node-stage={localEvidencePrimaryInWorkspace ? 'supporting' : 'default'}
      data-pqat-panel-depth="lower"
      style={{ minWidth: 0 }}
      aria-label={localEvidencePrimaryInWorkspace ? 'Operator readout for live thread' : 'Selected node detail'}
      data-pqat-selected-surface-role={localEvidencePrimaryInWorkspace ? 'supportingDetail' : 'standalone'}
    >
      <div className="pqat-eyebrow">Detail</div>
      <div className="pqat-selectedNodePanel__titleRow">
        <h2 className="pqat-selectedNodePanel__title">
          {localEvidencePrimaryInWorkspace ? 'Readout' : 'Selected node'}
        </h2>
        {onReturnToPlanIssueBand && localEvidencePrimaryInWorkspace ? (
          <button
            type="button"
            className="pqat-btn pqat-btn--sm pqat-btn--ghost pqat-movementReturnBtn"
            data-testid="analyze-selected-return-live-thread"
            aria-label="Return to live plan thread"
            onClick={() => onReturnToPlanIssueBand()}
          >
            Live thread
          </button>
        ) : null}
      </div>
      {(() => {
        const matchesStart = Boolean(triageFocusNodeId && selectedNodeId === triageFocusNodeId)
        const matchesPrimaryFinding = Boolean(
          triagePrimaryFindingId && findingsForSelectedNode.some((f) => f.findingId === triagePrimaryFindingId),
        )
        if (!matchesStart && !matchesPrimaryFinding) return null
        if (triageConflictsWithChosenThread) return null
        return (
          <div
            className="pqat-summaryContinuityCue pqat-summaryContinuityCue--compact"
            data-testid="analyze-selected-triage-cue"
            aria-label="Matches primary"
          >
            <span className="pqat-summaryContinuityCue__label">Triage</span>
            <span className="pqat-summaryContinuityCue__text">
              Matches <strong>primary</strong>
            </span>
          </div>
        )
      })()}
      {selectedNode ? (
        <div className="pqat-investigationThread">
        <div
          className={`pqat-readoutShell pqat-panel pqat-panel--workspace${localEvidencePrimaryInWorkspace ? ' pqat-readoutShell--lowerDepth' : ''}`}
          style={localEvidencePrimaryInWorkspace ? { marginTop: 4 } : { padding: 14, marginTop: 4 }}
          aria-label="Selected node readout"
        >
          <div className="pqat-readoutKicker">{localEvidencePrimaryInWorkspace ? 'Same operator' : 'Operator'}</div>
          <div className="pqat-readoutTitle">{nodeLabel(selectedNode)}</div>
          {(() => {
            const br = operatorBriefingLine(selectedNode)
            if (!br) return null
            if (localEvidencePrimaryInWorkspace) {
              return (
                <details className="pqat-details pqat-details--muted pqat-selectedNodeFold pqat-selectedNodeFold--first">
                  <summary className="pqat-selectedNodeFold__summary">Briefing</summary>
                  <div className="pqat-operatorBriefing pqat-operatorBriefing--compact" aria-label="Operator briefing">
                    <div className="pqat-operatorBriefing__kicker">Briefing</div>
                    {br}
                  </div>
                </details>
              )
            }
            return (
              <details className="pqat-details pqat-details--muted pqat-selectedNodeFold pqat-selectedNodeFold--first">
                <summary className="pqat-selectedNodeFold__summary">Briefing</summary>
                <div className="pqat-operatorBriefing pqat-operatorBriefing--compact" aria-label="Operator briefing">
                  <div className="pqat-operatorBriefing__kicker">Briefing</div>
                  {br}
                </div>
              </details>
            )
          })()}
          {onFocusFindingInList ? (
            localEvidencePrimaryInWorkspace ? (
              <AnalyzeLocalFindingsBridge
                findings={findingsForSelectedNode}
                onSeeInRankedList={onFocusFindingInList}
                terse={localEvidencePrimaryInWorkspace}
                graphBandHandlesRankedChoice={graphBandHandlesRankedChoice}
                graphBandRemembersWriteupPick={graphBandRemembersWriteupPick}
                chosenThreadOverridesStrongest={chosenThreadOverridesStrongest}
              />
            ) : (
              <AnalyzeLocalFindingsShelf
                variant="detail"
                findings={findingsForSelectedNode}
                onSeeInRankedList={onFocusFindingInList}
                testId="analyze-detail-local-findings-shelf"
              />
            )
          ) : null}
          {(() => {
            const hits = (analysis.summary.bottlenecks ?? []).filter((b) => (b.nodeIds ?? []).includes(selectedNode.nodeId))
            if (!hits.length) return null
            const primary = hits.reduce((a, b) => (a.rank <= b.rank ? a : b))
            const cls = bottleneckClassShortLabel(primary.bottleneckClass)
            const kicker = primary.rank === 1 ? 'Bottleneck · primary' : `Bottleneck · #${primary.rank} in stack`
            return (
                <details className="pqat-details pqat-details--muted pqat-selectedNodeFold" aria-label="How this operator ranks in bottleneck triage">
                <summary className="pqat-selectedNodeFold__summary">{kicker}</summary>
                <div className="pqat-selectedNodeFold__body">
                  <span className="pqat-selectedNodeInlineMeta" title="Heuristic bottleneck class">
                    {cls}
                  </span>{' '}
                  {primary.headline}
                </div>
              </details>
            )
          })()}
          {(() => {
            const js = joinLabelAndSubtitle(selectedNode, byId)
            if (!js?.subtitle) return null
            return <div className="pqat-selectedNodeSubtitle">{js.subtitle}</div>
          })()}
          <TechnicalIdCollapsible nodeId={selectedNode.nodeId} />
          {selectedNode.operatorInterpretation?.trim() ? (
            localEvidencePrimaryInWorkspace ? (
              <details className="pqat-details pqat-details--muted pqat-selectedNodeFold">
                <summary className="pqat-selectedNodeFold__summary">Interpretation</summary>
                <div className="pqat-selectedNodeInset" aria-label="Operator interpretation">
                  {selectedNode.operatorInterpretation}
                </div>
              </details>
            ) : (
              <details className="pqat-details pqat-details--muted pqat-selectedNodeFold">
                <summary className="pqat-selectedNodeFold__summary">Interpretation</summary>
                <div className="pqat-selectedNodeInset" aria-label="Operator interpretation">
                  {selectedNode.operatorInterpretation}
                </div>
              </details>
            )
          ) : null}
          {(() => {
            const ws = getWorkersFromPlanNode(selectedNode.node)
            const cue = workerSummaryCue(ws)
            if (!cue) return null
            return (
              <div className="pqat-selectedNodeWorkerCue" aria-label="Worker summary">
                {cue}
              </div>
            )
          })()}
          {relatedOptimizationForSelectedNode ? (
            <details className="pqat-details pqat-details--muted pqat-selectedNodeFold" aria-label="Related optimization suggestion">
              <summary className="pqat-selectedNodeFold__summary pqat-selectedNodeFold__summary--strong">
                {relatedOptimizationForSelectedNode.title}
              </summary>
              <div className="pqat-selectedNodeRelatedOpt">
                {relatedOptimizationIsTopLeverage && relatedOptimizationAlignsTriage && !triageConflictsWithChosenThread ? (
                  <div
                    className="pqat-triageSuggestionCue pqat-triageSuggestionCue--inline pqat-triageSuggestionCue--dense"
                    data-testid="analyze-selected-node-top-next-cue"
                  >
                    Matches primary
                  </div>
                ) : null}
                <div className="pqat-selectedNodeRelatedOpt__nextLabel">Next step</div>
                <div className="pqat-selectedNodeRelatedOpt__summary">{relatedOptimizationForSelectedNode.summary}</div>
                {relatedOptimizationForSelectedNode.recommendedNextAction ? (
                  <div className="pqat-selectedNodeRelatedOpt__action">
                    <span className="pqat-selectedNodeRelatedOpt__actionLead">Next · </span>
                    {relatedOptimizationForSelectedNode.recommendedNextAction}
                  </div>
                ) : null}
              </div>
            </details>
          ) : null}
          {(() => {
            const insights = indexInsightsForNodeId(analysis, selectedNode.nodeId)
            if (!insights.length) return null
            return (
              <details className="pqat-details pqat-details--muted pqat-selectedNodeFold" aria-label="Access path index insight">
                <summary className="pqat-selectedNodeFold__summary">Index</summary>
                <div className="pqat-selectedNodeIndexList">
                  {insights.map((ins) => (
                    <div key={`${ins.nodeId}-${ins.headline}-${ins.signalKinds.join(',')}`} className="pqat-selectedNodeIndexList__item">
                      <div className="pqat-selectedNodeIndexList__path">{formatAccessPathSummaryLine(ins)}</div>
                      <div>{ins.headline}</div>
                      <div className="pqat-selectedNodeIndexList__signals">Signals: {ins.signalKinds.join(', ')}</div>
                    </div>
                  ))}
                </div>
              </details>
            )
          })()}
          <div style={{ marginTop: 8, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              data-testid="analyze-copy-node-reference"
              onClick={async (e) => {
                e.stopPropagation()
                if (!selectedNodeId) return
                const text = nodeReferenceText(selectedNodeId, byId, { analysisId: analysis.analysisId })
                await copyNode.copy(text, 'Copied node reference')
              }}
              style={{ padding: '6px 10px', borderRadius: 10, cursor: 'pointer' }}
            >
              Copy reference
            </button>
            <button
              type="button"
              data-testid="analyze-selected-node-copy-artifact-link"
              aria-label={shareArtifactLinkAriaLabel(shareLinkUi.label, 'selectedNode')}
              onClick={async (e) => {
                e.stopPropagation()
                if (!selectedNodeId) return
                const path = analyzeDeepLinkPath(
                  locationPathname,
                  buildAnalyzeDeepLinkSearchParams({
                    analysisId: analysis.analysisId,
                    nodeId: selectedNodeId,
                  }),
                )
                await copyShareLink.copy(
                  analyzeDeepLinkClipboardPayload(appUrlForPath(path), analysis.analysisId, selectedNodeId, {
                    startHereHeadline: shareLinkStartHereHeadline,
                  }),
                  shareLinkUi.toast,
                )
              }}
              style={{ padding: '6px 10px', borderRadius: 10, cursor: 'pointer' }}
            >
              {shareLinkUi.label}
            </button>
            {copyNode.status ? (
              <div role="status" aria-live="polite" aria-atomic="true" style={{ fontSize: 12, opacity: 0.85 }}>
                {copyNode.status}
              </div>
            ) : null}
            {copyShareLink.status ? (
              <div role="status" aria-live="polite" aria-atomic="true" style={{ fontSize: 12, opacity: 0.85 }}>
                {copyShareLink.status}
              </div>
            ) : null}
          </div>
          <Suspense
            fallback={
              <div
                className="pqat-panelSkeleton"
                role="status"
                aria-busy="true"
                aria-label="Loading extended node detail"
                style={{ marginTop: 12 }}
              >
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="pqat-panelSkeleton__row" style={{ width: `${68 + (i % 4) * 6}%` }} />
                ))}
              </div>
            }
          >
            <AnalyzeSelectedNodeHeavySections analysis={analysis} selectedNode={selectedNode} />
          </Suspense>
        </div>
        </div>
      ) : (
        <div style={{ padding: 12, borderRadius: 12, border: '1px solid var(--border)', opacity: 0.9 }}>
          Click a node in the tree or a finding to select a node.
        </div>
      )}
    </div>
  )
}
