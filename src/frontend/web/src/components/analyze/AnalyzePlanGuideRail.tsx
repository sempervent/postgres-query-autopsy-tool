import type { ReactNode } from 'react'
import type { AnalysisFinding, AnalyzedPlanNode, OptimizationSuggestion, PlanAnalysisResult } from '../../api/types'
import { buildHotspots } from '../../presentation/hotspotPresentation'
import { joinLabelAndSubtitle } from '../../presentation/nodeLabels'
import { hotspotReferenceText } from '../../presentation/nodeReferences'
import { compactMetricsPreview } from '../../presentation/compactMetricsPreview'
import type { useCopyFeedback } from '../../presentation/useCopyFeedback'
import { ClickableRow } from '../ClickableRow'
import { ReferenceCopyButton } from '../ReferenceCopyButton'
import type { AnalyzeGuideSectionId } from '../../analyzeWorkspace/analyzeWorkspaceModel'
import {
  companionRailSurfaceStyle,
  planGuideRailClassName,
  type PlanGuideRailLayout,
} from './analyzePanelChrome'
import {
  suggestionConfidenceShort,
  suggestionFamilyLabel,
  suggestionPriorityShort,
} from '../../presentation/optimizationSuggestionsPresentation'
import {
  bottleneckCauseHintLine,
  bottleneckClassShortLabel,
  bottleneckKindShortLabel,
  bottlenecksForSummary,
} from '../../presentation/bottleneckPresentation'
import { normalizeStoryPropagationBeat } from '../../presentation/planReferencePresentation'
import { planStorySectionLabels } from '../../presentation/storyPresentation'
import { TechnicalIdCollapsible } from '../TechnicalIdCollapsible'
import { operatorBriefingLine } from '../../presentation/briefingReadoutPresentation'
import { severityLabel } from '../../presentation/localEvidencePresentation'
import { orderedFindingsForRailTopPreview } from '../../presentation/analyzeGuideRailPresentation'

export type AnalyzePlanGuideTriageEcho = {
  /** Deprecated in rail UI (Phase 113); headline stays in Summary only. */
  headline?: string
  scanLabels: string[]
  /** Present when Start here is finding-ranked — enables jump to the findings list. */
  primaryFindingId?: string | null
  /** Which primary path the summary used (Phase 112). */
  triagePrimaryRoute?: 'finding' | 'step' | 'overview'
}

export function AnalyzePlanGuideRail(props: {
  analysis: PlanAnalysisResult
  guideSectionOrder: AnalyzeGuideSectionId[]
  byId: Map<string, AnalyzedPlanNode>
  selectedNode: AnalyzedPlanNode | null
  selectedNodeId: string | null
  findingsForSelectedNode: AnalysisFinding[]
  filteredFindings: AnalysisFinding[]
  sortedOptimizationSuggestions: OptimizationSuggestion[]
  jumpToNodeId: (id: string) => void
  copyHotspot: ReturnType<typeof useCopyFeedback>
  nodeLabel: (n: AnalyzedPlanNode) => string
  /** `besideWorkspace`: stretch with Plan workspace row; scroll sections inside the rail. */
  railLayout?: PlanGuideRailLayout
  /** Echo summary triage without repeating full paragraphs (Phase 109). */
  triageEcho?: AnalyzePlanGuideTriageEcho | null
  /** Scroll the lower-band findings list to the Start here row (Phase 111). */
  onScrollToPrimaryFinding?: () => void
  /** Jump plan selection to Start here focus when the takeaway is inspect-step–driven (Phase 112). */
  onJumpTriageFocusInPlan?: () => void
  /** Phase 138: beside workspace + graph selection — collapse duplicate readout so the graph band stays primary. */
  railDigestMode?: boolean
  /** Phase 159: active local thread — fold triage echo by default so the rail stands down vs the graph issue band. */
  foldTriageEcho?: boolean
  /** Phase 147: active local finding for this node (canvas session); aligns rail with graph band. */
  activeLocalFindingId?: string | null
  /** Phase 147: chosen graph-band write-up is not the strongest local citation. */
  chosenThreadOverridesStrongest?: boolean
  /** Phase 165: active thread — rail stands down further so it does not compete with staged lower-band flow. */
  railThreadStage?: boolean
}) {
  const {
    analysis,
    guideSectionOrder,
    byId,
    selectedNode,
    selectedNodeId,
    findingsForSelectedNode,
    filteredFindings,
    sortedOptimizationSuggestions,
    jumpToNodeId,
    copyHotspot,
    nodeLabel,
    railLayout = 'stacked',
    triageEcho,
    onScrollToPrimaryFinding,
    onJumpTriageFocusInPlan,
    railDigestMode = false,
    foldTriageEcho = false,
    activeLocalFindingId = null,
    chosenThreadOverridesStrongest = false,
    railThreadStage = false,
  } = props

  const localThreadConflictsWithTriageFinding = Boolean(
    chosenThreadOverridesStrongest &&
      activeLocalFindingId &&
      triageEcho?.primaryFindingId &&
      activeLocalFindingId !== triageEcho.primaryFindingId,
  )

  const storyLbl = planStorySectionLabels()
  const railDigest = Boolean(railDigestMode && selectedNodeId && railLayout === 'besideWorkspace')
  const foldEcho = Boolean(foldTriageEcho && triageEcho && !railDigest)

  const triageEchoNarrative = triageEcho ? (
    <>
      {localThreadConflictsWithTriageFinding && triageEcho.scanLabels.length > 0 ? (
        <div
          className="pqat-planGuideTriageEcho__head"
          style={{ fontSize: 11, lineHeight: 1.45, opacity: 0.88, marginBottom: 8 }}
          data-testid="analyze-rail-triage-local-thread-conflict"
        >
          Local thread ≠ primary triage — both in Ranked.
        </div>
      ) : null}
      {triageEcho.scanLabels.length > 0 ? null : (
        <div className="pqat-planGuideTriageEcho__head" style={{ fontSize: 12, lineHeight: 1.45, opacity: 0.92 }}>
          {localThreadConflictsWithTriageFinding ? (
            <>
              Graph thread ≠ <strong>primary triage</strong> — both in Ranked.
            </>
          ) : triageEcho.triagePrimaryRoute === 'overview' ? (
            <>Same deck as <strong>primary</strong>.</>
          ) : (
            <>Same as summary.</>
          )}
        </div>
      )}
      {triageEcho.scanLabels.length ? (
        <ul className="pqat-planGuideTriageEcho__more">
          {triageEcho.scanLabels.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ) : null}
    </>
  ) : null

  const sections: Record<AnalyzeGuideSectionId, ReactNode> = {
    selection: (
      <div
        className={`pqat-readoutShell${railDigest ? ' pqat-readoutShell--railDigest' : ''}`}
        style={{ marginBottom: 14 }}
        aria-label="Selected node snapshot"
      >
        {selectedNode ? (
          <>
            <div className="pqat-readoutKicker">{railDigest ? 'In focus' : 'Focused operator'}</div>
            <div className="pqat-readoutTitle">{nodeLabel(selectedNode)}</div>
            {railDigest ? (
              <details className="pqat-details pqat-details--muted pqat-readoutDigestBlock">
                <summary style={{ cursor: 'pointer', fontSize: 12 }}>Readout</summary>
                <div className="pqat-railFoldBody">
                  {(() => {
                    const br = operatorBriefingLine(selectedNode)
                    return br ? (
                      <div className="pqat-operatorBriefing" aria-label="Operator briefing">
                        <div className="pqat-operatorBriefing__kicker">Briefing</div>
                        {br}
                      </div>
                    ) : null
                  })()}
                  {(() => {
                    const js = joinLabelAndSubtitle(selectedNode, byId)
                    if (!js?.subtitle) return null
                    return <div style={{ marginTop: 4, fontSize: 12, opacity: 0.85 }}>{js.subtitle}</div>
                  })()}
                  {compactMetricsPreview(selectedNode.metrics as Record<string, unknown>).length ? (
                    <ul style={{ margin: '8px 0 0', paddingLeft: 16, fontSize: 11, fontFamily: 'var(--mono)', opacity: 0.9 }}>
                      {compactMetricsPreview(selectedNode.metrics as Record<string, unknown>).map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  ) : null}
                  {selectedNode.operatorInterpretation?.trim() ? (
                    <div className="pqat-railFoldBody pqat-railFoldBody--readout" aria-label="Selection interpretation">
                      {selectedNode.operatorInterpretation}
                    </div>
                  ) : null}
                </div>
              </details>
            ) : (
              <>
                {(() => {
                  const br = operatorBriefingLine(selectedNode)
                  return br ? (
                    <div className="pqat-operatorBriefing" aria-label="Operator briefing">
                      <div className="pqat-operatorBriefing__kicker">Briefing</div>
                      {br}
                    </div>
                  ) : null
                })()}
                {(() => {
                  const js = joinLabelAndSubtitle(selectedNode, byId)
                  if (!js?.subtitle) return null
                  return <div style={{ marginTop: 4, fontSize: 12, opacity: 0.85 }}>{js.subtitle}</div>
                })()}
                {compactMetricsPreview(selectedNode.metrics as Record<string, unknown>).length ? (
                  <ul style={{ margin: '8px 0 0', paddingLeft: 16, fontSize: 11, fontFamily: 'var(--mono)', opacity: 0.9 }}>
                    {compactMetricsPreview(selectedNode.metrics as Record<string, unknown>).map((l) => (
                      <li key={l}>{l}</li>
                    ))}
                  </ul>
                ) : null}
                {selectedNode.operatorInterpretation?.trim() ? (
                  <details className="pqat-details pqat-details--muted pqat-railSelectionDetails">
                    <summary style={{ cursor: 'pointer', fontSize: 12 }}>Plain-language readout</summary>
                    <div className="pqat-railFoldBody pqat-railFoldBody--readout" aria-label="Selection interpretation">
                      {selectedNode.operatorInterpretation}
                    </div>
                  </details>
                ) : null}
                {(() => {
                  const activeFinding = activeLocalFindingId
                    ? findingsForSelectedNode.find((f) => f.findingId === activeLocalFindingId)
                    : undefined
                  if (chosenThreadOverridesStrongest && activeFinding) {
                    return (
                      <div
                        className="pqat-railFoldBody pqat-railFoldBody--signal"
                        data-testid="analyze-rail-selection-local-thread"
                      >
                        <span style={{ fontWeight: 700 }}>Local thread ·</span> {activeFinding.title}
                      </div>
                    )
                  }
                  if (findingsForSelectedNode.filter((f) => f.severity >= 3)[0]) {
                    return (
                      <div className="pqat-railFoldBody pqat-railFoldBody--signal">
                        <span style={{ fontWeight: 700 }}>Top signal:</span>{' '}
                        {findingsForSelectedNode.filter((f) => f.severity >= 3)[0]?.title}
                      </div>
                    )
                  }
                  if (findingsForSelectedNode[0]) {
                    return (
                      <div className="pqat-railFoldBody pqat-railFoldBody--signalSoft">
                        <span style={{ fontWeight: 700 }}>Finding:</span> {findingsForSelectedNode[0].title}
                      </div>
                    )
                  }
                  return null
                })()}
              </>
            )}
            <TechnicalIdCollapsible nodeId={selectedNode.nodeId} />
          </>
        ) : (
          <div style={{ fontSize: 13, opacity: 0.88, lineHeight: 1.45 }}>
            Click the graph, a hotspot, or a finding to anchor selection here.
          </div>
        )}
      </div>
    ),
    whatHappened: railDigest ? (
      <details className="pqat-details pqat-details--muted pqat-railDigestFold" data-testid="analyze-rail-plan-narrative-fold">
        <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 650, color: 'var(--text-h)' }}>Plan narrative</summary>
        <div className="pqat-railPlanNarrativeOpen">
          {analysis.planStory?.planOverview ? (
            <div className="pqat-storyLane pqat-storyLane--orientation">
              <div className="pqat-storyLane__eyebrow">{storyLbl.orientation}</div>
              <div className="pqat-storyLane__body">{analysis.planStory.planOverview}</div>
            </div>
          ) : null}
          <div className="pqat-storyLane pqat-storyLane--pressure">
            <div className="pqat-storyLane__eyebrow">What happened (clamped)</div>
            <div
              className="pqat-storyLane__body"
              style={{
                display: '-webkit-box',
                WebkitLineClamp: 6,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                whiteSpace: 'pre-wrap',
                color: 'var(--text-secondary)',
              }}
            >
              {analysis.narrative.whatHappened}
            </div>
          </div>
          {analysis.planStory?.propagationBeats?.length ? (
            <div className="pqat-railFoldBody">
              <div className="pqat-storyLane pqat-storyLane--flow">
                <div className="pqat-storyLane__eyebrow">{storyLbl.flow}</div>
                <ul style={{ margin: 0, padding: 0 }}>
                  {analysis.planStory.propagationBeats.map((raw, i) => {
                    const b = normalizeStoryPropagationBeat(raw)
                    return (
                      <li key={`flow-${i}`} className="pqat-storyBeatRow" style={{ paddingLeft: 10 }}>
                        <div className="pqat-storyBeatRow__text">{b.text}</div>
                        {b.focusNodeId ? (
                          <button
                            type="button"
                            className="pqat-btn pqat-btn--sm pqat-btn--ghost"
                            onClick={() => jumpToNodeId(b.focusNodeId!)}
                            style={{ marginTop: 6 }}
                          >
                            Focus {b.anchorLabel?.trim() ? `· ${b.anchorLabel}` : 'operator'}
                          </button>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          ) : null}
        </div>
      </details>
    ) : (
      <>
        <h3 style={{ fontSize: 13, margin: '0 0 8px', color: 'var(--text-h)' }}>Plan narrative</h3>
        {analysis.planStory?.planOverview ? (
          <div className="pqat-storyLane pqat-storyLane--orientation">
            <div className="pqat-storyLane__eyebrow">{storyLbl.orientation}</div>
            <div className="pqat-storyLane__body">{analysis.planStory.planOverview}</div>
          </div>
        ) : null}
        <div className="pqat-storyLane pqat-storyLane--pressure">
          <div className="pqat-storyLane__eyebrow">What happened (clamped)</div>
          <div
            className="pqat-storyLane__body"
            style={{
              display: '-webkit-box',
              WebkitLineClamp: 6,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              whiteSpace: 'pre-wrap',
              color: 'var(--text-secondary)',
            }}
          >
            {analysis.narrative.whatHappened}
          </div>
        </div>
        {analysis.planStory?.propagationBeats?.length ? (
          <div className="pqat-railFoldBody">
            <div className="pqat-storyLane pqat-storyLane--flow">
              <div className="pqat-storyLane__eyebrow">{storyLbl.flow}</div>
              <ul style={{ margin: 0, padding: 0 }}>
                {analysis.planStory.propagationBeats.map((raw, i) => {
                  const b = normalizeStoryPropagationBeat(raw)
                  return (
                    <li key={`flow-${i}`} className="pqat-storyBeatRow" style={{ paddingLeft: 10 }}>
                      <div className="pqat-storyBeatRow__text">{b.text}</div>
                      {b.focusNodeId ? (
                        <button
                          type="button"
                          className="pqat-btn pqat-btn--sm pqat-btn--ghost"
                          onClick={() => jumpToNodeId(b.focusNodeId!)}
                          style={{ marginTop: 6 }}
                        >
                          Focus {b.anchorLabel?.trim() ? `· ${b.anchorLabel}` : 'operator'}
                        </button>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        ) : null}
      </>
    ),
    mainBottlenecks: (() => {
      const bn = bottlenecksForSummary(analysis.summary.bottlenecks)
      const inner = !bn.length ? (
        <>
          <h3 style={{ fontSize: 13, margin: '14px 0 6px' }}>Main bottlenecks</h3>
          <div style={{ fontSize: 12, opacity: 0.85, lineHeight: 1.4 }}>
            No prioritized bottleneck list for this snapshot (often missing ANALYZE timing). Hotspots and findings still apply.
          </div>
        </>
      ) : (
        <>
          <h3 style={{ fontSize: 13, margin: '14px 0 8px', color: 'var(--text-h)' }}>Main bottlenecks</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {bn.map((b) => {
              const anchor = b.nodeIds[0]
              return (
                <div key={b.insightId} className="pqat-bottleneckCard" aria-label={`Bottleneck ${b.rank}: ${b.headline}`}>
                  <div className="pqat-bottleneckCard__chips">
                    <span className="pqat-bottleneckChip">#{b.rank}</span>
                    <span className="pqat-bottleneckChip pqat-bottleneckChip--class">{bottleneckClassShortLabel(b.bottleneckClass)}</span>
                    <span className="pqat-bottleneckChip">{bottleneckKindShortLabel(b.kind)}</span>
                    {bottleneckCauseHintLine(b.causeHint) ? (
                      <span className="pqat-bottleneckChip pqat-bottleneckChip--cause">{bottleneckCauseHintLine(b.causeHint)}</span>
                    ) : null}
                  </div>
                  <div className="pqat-bottleneckCard__headline">{b.headline}</div>
                  <div className={`pqat-bottleneckCard__detail${railDigest ? ' pqat-bottleneckCard__detail--digest' : ''}`}>{b.detail}</div>
                  {b.operatorBriefingLine?.trim() ? (
                    <div className="pqat-bottleneckCard__briefing" aria-label="Operator briefing">
                      <span className="pqat-bottleneckCard__briefingKicker">Briefing</span>
                      {b.operatorBriefingLine}
                    </div>
                  ) : null}
                  {b.symptomNote ? <div className="pqat-bottleneckCard__symptom">{b.symptomNote}</div> : null}
                  {b.propagationNote?.trim() ? <div className="pqat-bottleneckCard__propagation">{b.propagationNote}</div> : null}
                  {anchor ? (
                    <button
                      type="button"
                      className="pqat-btn pqat-btn--sm pqat-btn--ghost"
                      onClick={() => jumpToNodeId(anchor)}
                    >
                      {b.humanAnchorLabel?.trim()
                        ? `Focus · ${b.humanAnchorLabel.length > 72 ? `${b.humanAnchorLabel.slice(0, 71)}…` : b.humanAnchorLabel}`
                        : 'Focus operator'}
                    </button>
                  ) : null}
                </div>
              )
            })}
          </div>
        </>
      )
      if (!railDigest) return inner
      return (
        <details className="pqat-details pqat-details--muted pqat-railDigestFold" data-testid="analyze-rail-bottlenecks-fold">
          <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 650, color: 'var(--text-h)' }}>
            Main bottlenecks{bn.length ? ` (${bn.length})` : ''}
          </summary>
          <div className="pqat-railFoldBody">{inner}</div>
        </details>
      )
    })(),
    hotspots: (() => {
      const hs = buildHotspots(analysis)
      const hotspotList = !hs.length ? (
        (() => {
          const s = analysis.summary
          const hotspotIdCount =
            (s.topExclusiveTimeHotspotNodeIds?.length ?? 0) +
            (s.topInclusiveTimeHotspotNodeIds?.length ?? 0) +
            (s.topSharedReadHotspotNodeIds?.length ?? 0)
          const anyIds = hotspotIdCount > 0
          const msg = anyIds
            ? 'Summary referenced hotspots that did not resolve in the current node list—try reloading the analysis.'
            : !s.hasActualTiming && !s.hasBuffers
              ? 'No hotspots available. Use EXPLAIN (ANALYZE, BUFFERS) so timing and shared-read lists can be built.'
              : s.hasBuffers && !s.hasActualTiming
                ? 'No timing-based hotspots; buffer counters were detected—check shared-read hotspot ids if any.'
                : 'No hotspot node ids were produced for this plan (sparse timing or read data).'
          return <div style={{ opacity: 0.85, fontSize: 12 }}>{msg}</div>
        })()
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {hs.slice(0, 8).map((h) => (
            <ClickableRow
              key={`${h.kind}-${h.nodeId}`}
              selected={h.nodeId === selectedNodeId}
              aria-label={`Hotspot: ${h.label}`}
              onActivate={() => jumpToNodeId(h.nodeId)}
              style={{
                padding: 8,
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'transparent',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{h.label}</div>
                <ReferenceCopyButton
                  aria-label="Copy hotspot reference"
                  onCopy={() =>
                    copyHotspot.copy(
                      hotspotReferenceText(
                        h.nodeId,
                        byId,
                        h.kind === 'exclusiveTime'
                          ? 'exclusive runtime hotspot'
                          : h.kind === 'subtreeTime'
                            ? 'subtree runtime hotspot'
                            : 'shared reads hotspot',
                        { analysisId: analysis.analysisId },
                      ),
                      'Copied hotspot reference',
                    )
                  }
                />
              </div>
              <div style={{ marginTop: 2, fontFamily: 'var(--mono)', fontSize: 11, opacity: 0.82 }}>
                {h.kind === 'exclusiveTime' ? 'exclusive runtime' : h.kind === 'subtreeTime' ? 'subtree runtime' : 'shared reads'}
                {h.evidence ? ` · ${h.evidence}` : ''}
              </div>
            </ClickableRow>
          ))}
        </div>
      )
      const digestHotspots = (
        <details className="pqat-details pqat-details--muted pqat-railDigestFold" data-testid="analyze-rail-hotspots-fold">
          <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 650, color: 'var(--text-h)' }}>
            Jump targets{hs.length ? ` (${Math.min(hs.length, 8)})` : ''}
          </summary>
          <div className="pqat-railFoldBody">{hotspotList}</div>
        </details>
      )
      const classicHotspots = (
        <>
          <h3 style={{ fontSize: 13, margin: '14px 0 8px', color: 'var(--text-h)' }}>Where to inspect next</h3>
          {analysis.planStory?.inspectFirstPath?.trim() ? (
            <div className="pqat-hint" style={{ marginBottom: 10, fontSize: 12, lineHeight: 1.45 }} aria-label="Investigation path pointer">
              <span className="pqat-inlineMeta">{storyLbl.startHere} · </span>
              The numbered steps live under <strong>Summary · Plan briefing</strong> above—use the hotspots below to jump into the tree
              without repeating that block here.
            </div>
          ) : null}
          {hotspotList}
        </>
      )
      return (
        <>
          {railDigest ? digestHotspots : classicHotspots}
          {copyHotspot.status ? (
            <div className="pqat-railFoldBody pqat-hint" role="status" aria-live="polite" aria-atomic="true" style={{ fontSize: 11, opacity: 0.85 }}>
              {copyHotspot.status}
            </div>
          ) : null}
        </>
      )
    })(),
    topFindings: (() => {
      const previewRows = orderedFindingsForRailTopPreview(
        filteredFindings,
        activeLocalFindingId,
        chosenThreadOverridesStrongest,
        4,
      )
      const rows = (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {previewRows.map((f: AnalysisFinding) => {
            const anchorId = (f.nodeIds ?? [])[0]
            const isLocalThreadRow = Boolean(
              chosenThreadOverridesStrongest && activeLocalFindingId && f.findingId === activeLocalFindingId,
            )
            return (
              <ClickableRow
                key={`rail-${f.findingId}`}
                selected={!!anchorId && anchorId === selectedNodeId}
                aria-label={isLocalThreadRow ? `Local thread: ${f.title}` : `Top finding: ${f.title}`}
                onActivate={() => {
                  if (anchorId) jumpToNodeId(anchorId)
                }}
                style={{
                  padding: 8,
                  borderRadius: 10,
                  border: isLocalThreadRow
                    ? '1px solid color-mix(in srgb, var(--accent-border) 55%, var(--border))'
                    : '1px solid var(--border)',
                  background: isLocalThreadRow
                    ? 'color-mix(in srgb, var(--accent-bg) 22%, transparent)'
                    : 'color-mix(in srgb, var(--accent-bg) 10%, transparent)',
                  boxShadow: isLocalThreadRow ? 'inset 3px 0 0 color-mix(in srgb, var(--accent-border) 45%, transparent)' : undefined,
                }}
                data-finding-id={f.findingId}
              >
                <div style={{ fontSize: 11, opacity: 0.85 }}>
                  [{severityLabel(f.severity)}] <span style={{ fontWeight: 700 }}>{f.title}</span>
                  {isLocalThreadRow ? (
                    <span className="pqat-hint" style={{ marginLeft: 6, fontSize: 10, fontWeight: 600, opacity: 0.85 }}>
                      · graph thread
                    </span>
                  ) : null}
                </div>
                {railDigest ? null : <div style={{ fontSize: 11, opacity: 0.88, marginTop: 4, lineHeight: 1.35 }}>{f.summary}</div>}
              </ClickableRow>
            )
          })}
          {filteredFindings.length === 0 ? <div style={{ fontSize: 12, opacity: 0.8 }}>No findings match the current filter.</div> : null}
        </div>
      )
      if (!railDigest) {
        return (
          <>
            <h3 style={{ fontSize: 13, margin: '14px 0 8px' }}>Top findings</h3>
            {rows}
          </>
        )
      }
      return (
        <details className="pqat-details pqat-details--muted pqat-railDigestFold" data-testid="analyze-rail-top-findings-fold">
          <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 650, color: 'var(--text-h)' }}>Top findings (skim)</summary>
          <div className="pqat-railFoldBody">{rows}</div>
        </details>
      )
    })(),
    nextSteps:
      sortedOptimizationSuggestions.length > 0 ? (
        railDigest ? (
          <details className="pqat-details pqat-details--muted" style={{ marginTop: 4 }}>
            <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 650 }}>Next steps (preview)</summary>
            <div className="pqat-hint pqat-hint--tight" style={{ fontSize: 11, margin: '8px 0', lineHeight: 1.4 }}>
              Skim only — full cards live in the lower <strong>Next steps</strong> band.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sortedOptimizationSuggestions.slice(0, 2).map((s) => {
                const target = (s.targetNodeIds ?? [])[0]
                const targetLabel = target && byId.get(target) ? nodeLabel(byId.get(target)!) : target
                const focusName = (s.targetDisplayLabel ?? targetLabel ?? target)?.trim()
                return (
                  <div
                    key={`rail-sg-${s.suggestionId}`}
                    style={{
                      padding: 8,
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      fontSize: 12,
                      lineHeight: 1.4,
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>{s.title}</div>
                    <div style={{ marginTop: 3, fontSize: 10, opacity: 0.78 }}>
                      {suggestionFamilyLabel(s.suggestionFamily)} · {suggestionConfidenceShort(s.confidence)} ·{' '}
                      {suggestionPriorityShort(s.priority)}
                    </div>
                    {s.recommendedNextAction ? (
                      <div style={{ marginTop: 4, opacity: 0.88, fontSize: 11 }}>
                        <span style={{ fontWeight: 650 }}>Next · </span>
                        {s.recommendedNextAction}
                      </div>
                    ) : null}
                    {target ? (
                      <button
                        type="button"
                        onClick={() => jumpToNodeId(target)}
                        style={{ marginTop: 6, fontSize: 11, padding: '4px 8px', borderRadius: 8, cursor: 'pointer' }}
                      >
                        Focus {focusName || 'node'}
                      </button>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </details>
        ) : (
          <>
            <h3 style={{ fontSize: 13, margin: '14px 0 8px' }}>Next steps (preview)</h3>
            <div className="pqat-hint" style={{ fontSize: 11, margin: '-4px 0 8px', lineHeight: 1.4 }}>
              Full ranked cards are in the lower workspace—this is a fast skim of the top experiments.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sortedOptimizationSuggestions.slice(0, 2).map((s) => {
                const target = (s.targetNodeIds ?? [])[0]
                const targetLabel = target && byId.get(target) ? nodeLabel(byId.get(target)!) : target
                const focusName = (s.targetDisplayLabel ?? targetLabel ?? target)?.trim()
                return (
                  <div
                    key={`rail-sg-${s.suggestionId}`}
                    style={{
                      padding: 8,
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      fontSize: 12,
                      lineHeight: 1.4,
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>{s.title}</div>
                    <div style={{ marginTop: 3, fontSize: 10, opacity: 0.78 }}>
                      {suggestionFamilyLabel(s.suggestionFamily)} · {suggestionConfidenceShort(s.confidence)} ·{' '}
                      {suggestionPriorityShort(s.priority)}
                    </div>
                    <div style={{ marginTop: 4, opacity: 0.9 }}>{s.summary}</div>
                    {s.recommendedNextAction ? (
                      <div style={{ marginTop: 4, opacity: 0.88, fontSize: 11 }}>
                        <span style={{ fontWeight: 650 }}>Next · </span>
                        {s.recommendedNextAction}
                      </div>
                    ) : null}
                    {target ? (
                      <button
                        type="button"
                        onClick={() => jumpToNodeId(target)}
                        style={{ marginTop: 6, fontSize: 11, padding: '4px 8px', borderRadius: 8, cursor: 'pointer' }}
                      >
                        Focus {focusName || 'node'}
                      </button>
                    ) : null}
                  </div>
                )
              })}
            </div>
            <div style={{ fontSize: 11, opacity: 0.75, marginTop: 8 }}>Full list below.</div>
          </>
        )
      )
      : null,
    sourceQuery: analysis.queryText ? (
      <details className="pqat-planGuideSourceQuery">
        <summary style={{ cursor: 'pointer', fontSize: 12 }}>Source query</summary>
        <pre className="pqat-planGuideSourceQuery__pre">{analysis.queryText}</pre>
      </details>
    ) : null,
  }

  const surface = companionRailSurfaceStyle(railLayout)
  const beside = railLayout === 'besideWorkspace'
  const selectionPinnedBeside = beside && guideSectionOrder.includes('selection')
  const bodySectionOrder = selectionPinnedBeside
    ? guideSectionOrder.filter((sid) => sid !== 'selection')
    : guideSectionOrder

  return (
    <aside
      aria-label="Graph companion"
      data-pqat-rail-layout={railLayout}
      data-pqat-rail-digest={railDigest ? '1' : undefined}
      data-pqat-rail-thread-stage={railThreadStage ? '1' : undefined}
      data-pqat-plan-guide-stage={foldEcho || railDigest ? 'echoFolded' : 'default'}
      className={planGuideRailClassName}
      style={{ ...surface, minWidth: 0 }}
    >
      <div className="pqat-planGuideRail__header" style={{ flexShrink: 0 }}>
        <div className="pqat-eyebrow">Companion</div>
        <div
          style={{
            fontWeight: 750,
            fontSize: '0.9375rem',
            letterSpacing: '-0.02em',
            color: 'var(--text-h)',
            marginBottom: beside ? 0 : 12,
          }}
        >
          Plan guide
        </div>
        <p className="pqat-help-inline" style={{ marginTop: beside ? 6 : 0, marginBottom: beside ? 8 : 6 }} data-testid="analyze-plan-guide-kicker">
          Not raw EXPLAIN.
        </p>
        {triageEcho &&
        (triageEcho.scanLabels.length > 0 ||
          (triageEcho.triagePrimaryRoute === 'finding' && onScrollToPrimaryFinding) ||
          (triageEcho.triagePrimaryRoute === 'step' && onJumpTriageFocusInPlan)) ? (
          <div className="pqat-planGuideTriageEcho" data-testid="analyze-guide-triage-echo" aria-label="Summary triage echo">
            <div className="pqat-planGuideTriageEcho__label">Summary</div>
            {railDigest ? (
              <details className="pqat-details pqat-details--muted pqat-railDigestFold" style={{ marginTop: 4 }} data-testid="analyze-rail-triage-echo-fold">
                <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 650 }}>Summary thread</summary>
                <div className="pqat-railFoldBody">{triageEchoNarrative}</div>
              </details>
            ) : foldEcho ? (
              <details
                className="pqat-details pqat-details--muted pqat-railDigestFold"
                style={{ marginTop: 4 }}
                data-testid="analyze-rail-triage-echo-fold-active"
                open={false}
              >
                <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 650 }}>Summary thread</summary>
                <div className="pqat-railFoldBody">{triageEchoNarrative}</div>
              </details>
            ) : (
              triageEchoNarrative
            )}
            {triageEcho.primaryFindingId?.trim() &&
            triageEcho.triagePrimaryRoute === 'finding' &&
            onScrollToPrimaryFinding &&
            !localThreadConflictsWithTriageFinding ? (
              <button
                type="button"
                className="pqat-btn pqat-btn--sm pqat-btn--ghost"
                data-testid="analyze-guide-jump-primary-finding"
                onClick={() => onScrollToPrimaryFinding()}
              >
                Primary finding in list
              </button>
            ) : null}
            {triageEcho.triagePrimaryRoute === 'step' && onJumpTriageFocusInPlan ? (
              <button
                type="button"
                className="pqat-btn pqat-btn--sm pqat-btn--ghost"
                data-testid="analyze-guide-jump-triage-plan"
                onClick={() => onJumpTriageFocusInPlan()}
              >
                Triage target in plan
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {selectionPinnedBeside ? (
        <div className="pqat-planGuideRail__stickyBand">{sections.selection}</div>
      ) : null}
      <div
        className="pqat-planGuideRail__body"
        aria-label={beside ? 'Plan guide — scrollable sections' : undefined}
        style={
          beside
            ? { flex: 1, minHeight: 0, overflowY: 'auto', paddingTop: selectionPinnedBeside ? 8 : 12 }
            : { paddingTop: 0 }
        }
      >
        {bodySectionOrder.map((sid) => {
          const el = sections[sid]
          return el ? <div key={sid}>{el}</div> : null
        })}
      </div>
    </aside>
  )
}
