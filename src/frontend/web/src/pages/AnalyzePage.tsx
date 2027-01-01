import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import type { AnalyzedPlanNode, OptimizationSuggestion, PlanAnalysisResult } from '../api/types'
import {
  AccessDeniedError,
  AnalysisNotFoundError,
  ArtifactCorruptError,
  ArtifactIncompatibleSchemaError,
  analyzePlanWithQuery,
  exportHtml,
  exportJson,
  exportMarkdown,
  fetchAppConfig,
  getAnalysis,
  PlanParseError,
} from '../api/client'
import { nodeShortLabel } from '../presentation/nodeLabels'
import { buildAnalyzeGraph } from '../presentation/analyzeGraphAdapter'
import { applyGraphView, revealPath } from '../presentation/analyzeGraphState'
import {
  sortSuggestionsForLeverage,
  normalizeOptimizationSuggestionsForDisplay,
} from '../presentation/optimizationSuggestionsPresentation'
import { AnalyzeDeepLinkParam, buildAnalyzeDeepLinkSearchParams } from '../presentation/artifactLinks'
import { buildSuggestedExplainSql } from '../presentation/explainCommandBuilder'
import { rankedFindingsForNode } from '../presentation/analyzeFindingPivot'
import { resolveActiveLocalThread, shouldSuppressSelectedNodeTriageContinuityCue } from '../presentation/analyzeActiveLocalThread'
import type { AnalyzeGraphRankedHandoffOpts } from '../presentation/analyzeGraphRankedHandoffOpts'
import { exportDownloadSuccessHint } from '../presentation/exportStatusCopy'
import { scrollIntoViewOptionsForUser } from '../presentation/motionPreferences'
import { useCopyFeedback } from '../presentation/useCopyFeedback'
import { useWorkspaceLayoutTier } from '../hooks/useWorkspaceLayoutTier'
import { useAnalyzeWorkspaceLayout } from '../analyzeWorkspace/useAnalyzeWorkspaceLayout'
import type { AnalyzeLowerBandColumnId } from '../analyzeWorkspace/analyzeWorkspaceModel'
import { AnalyzeCapturePanel } from '../components/analyze/AnalyzeCapturePanel'
import { AnalyzeSummaryCard } from '../components/analyze/AnalyzeSummaryCard'
import { LowerBandPanelSkeleton } from '../components/HeavyPanelShell'
import { AnalyzePlanWorkspacePanel } from '../components/analyze/AnalyzePlanWorkspacePanel'
import { AnalyzePlanGuideRail } from '../components/analyze/AnalyzePlanGuideRail'
import { ANALYZE_RANKED_FINDINGS_ANCHOR_ID } from '../presentation/analyzeWayfindingAnchors'
import {
  scrollAnalyzeRankedRegionIntoView,
  scrollAnalyzeRankedRegionIntoViewWithRetry,
} from '../presentation/analyzeRankedRegionNav'
import { scrollAnalyzePlanIssueBandIntoViewWithRetry } from '../presentation/analyzePlanBandNav'
import {
  scrollAnalyzeSelectedNodeDetailIntoViewWithRetry,
} from '../presentation/analyzeSelectedNodeNav'
import { shouldShowAnalyzeLiveThreadReturn } from '../presentation/analyzeLiveThreadReturnPresentation'
import {
  afterAnalyzeWorkspaceColumnReveal,
  revealWorkspaceAndSelectedForDetail,
} from '../presentation/analyzeWorkspaceReveal'
import { queryRankedFindingRow } from '../presentation/analyzeEvidenceDom'
import { AnalyzeWorkflowGuide } from '../help/AnalyzeWorkflowGuide'
import { WorkflowGuideBar } from '../help/WorkflowGuideBar'
import { ANALYZE_WORKFLOW_GUIDE_TITLE_ID } from '../help/workflowGuideDomIds'
import { isWorkflowGuideHotkey, workflowGuideHotkeyShouldIgnoreTarget } from '../help/workflowGuideHotkey'
import { openWorkflowGuideWhenUrlRequests } from '../help/workflowGuideOpenFromUrl'
import { ANALYZE_PLAN_EXAMPLES, getAnalyzePlanExample, type AnalyzePlanExampleId } from '../examples/analyzePlanExamples'
import {
  buildAnalyzeTriageBundle,
  filterTriageEchoScanLabels,
  suggestionAlignsWithAnalyzeTriage,
} from '../presentation/analyzeOutputGuidance'
import {
  injectTriageIntoHtml,
  jsonExportWithTriageEnvelope,
  markdownTriagePreamble,
} from '../presentation/analyzeExportTriage'
import { TryAnalyzeExampleChips } from '../components/examples/TryPlanExampleChips'
import {
  readAnalyzeGuideInitialOpen,
  readWorkflowGuideDismissed,
  urlWantsWorkflowGuide,
  WorkflowGuideQueryParam,
  writeWorkflowGuideDismissed,
} from '../help/workflowGuidePrefs'

const ANALYZE_GUIDE_PANEL_ID = 'analyze-workflow-guide-panel'

const AnalyzeFindingsPanel = lazy(() =>
  import('../components/analyze/AnalyzeFindingsPanel').then((m) => ({ default: m.AnalyzeFindingsPanel })),
)
const AnalyzeOptimizationSuggestionsPanel = lazy(() =>
  import('../components/analyze/AnalyzeOptimizationSuggestionsPanel').then((m) => ({ default: m.AnalyzeOptimizationSuggestionsPanel })),
)
const AnalyzeSelectedNodePanel = lazy(() =>
  import('../components/analyze/AnalyzeSelectedNodePanel').then((m) => ({ default: m.AnalyzeSelectedNodePanel })),
)

function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function AnalyzePage() {
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [input, setInput] = useState('')
  const [queryText, setQueryText] = useState('')
  const [explainToggles, setExplainToggles] = useState({
    analyze: true,
    verbose: true,
    buffers: true,
    costs: true,
  })
  const [sendExplainMetadata, setSendExplainMetadata] = useState(true)
  const [recordedExplainCommand, setRecordedExplainCommand] = useState('')
  const [analysis, setAnalysis] = useState<PlanAnalysisResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadingPersisted, setLoadingPersisted] = useState(false)
  /** Ranked thread copy: `?analysis=` restore vs fresh run in this tab (Phase 134). */
  const [analyzeRankedHandoffOrigin, setAnalyzeRankedHandoffOrigin] = useState<'link' | 'session'>('session')
  const [exportAnalyzeBusyKind, setExportAnalyzeBusyKind] = useState<'md' | 'html' | 'json' | null>(null)
  const [exportAnalyzeHint, setExportAnalyzeHint] = useState<string | null>(null)
  const [appConfig, setAppConfig] = useState<import('../api/types').AppConfig | null>(null)

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  /**
   * Phase 140: true only after intentional plan navigation (graph/search/text tree, Open in plan, deep-link node, etc.),
   * not merely because Analyze defaulted to root — gates aggressive quiet/collapse UI.
   */
  const [userGraphInvestigationActive, setUserGraphInvestigationActive] = useState(false)
  /**
   * Phase 143: true when the user last focused a node from the graph canvas, search hit, deep-link node, or Analyze `node=` hint —
   * false when the selection came from the text tree. Gates shelf preview density so the graph workspace can carry more context.
   */
  const [planInvestigationViaCanvas, setPlanInvestigationViaCanvas] = useState(false)
  const prevAnalysisIdForFocusRef = useRef<string | null>(null)
  /** Explicit open from plan band / detail — scroll + brief highlight in lower list. */
  const [graphPivotFindingId, setGraphPivotFindingId] = useState<string | null>(null)
  /** Phase 142: Ranked thread hint when pivot opened from graph issue band (vs shelf/bridge). */
  const [graphPivotFromIssueBand, setGraphPivotFromIssueBand] = useState(false)
  /** Phase 143: local findings citing the node when graph band opened Ranked (continuity copy). */
  const [graphPivotLocalCitationCount, setGraphPivotLocalCitationCount] = useState(0)
  /** Phase 144: graph band opened a write-up that is not the strongest local citation (cluster picker). */
  const [graphPivotFromIssueBandNonPrimary, setGraphPivotFromIssueBandNonPrimary] = useState(false)
  /** Phase 145: canvas session — last graph-band Ranked write-up pick per node (cleared with analysis / Clear). */
  const [graphBandRankedPickByNodeId, setGraphBandRankedPickByNodeId] = useState<Record<string, string>>({})
  const graphBandPickAnalysisIdRef = useRef<string | null>(null)
  /** Phase 156: last `?node=` value this page treated as authoritative — avoids URL→selection stomp when selection moves first and searchParams lag one frame. */
  const lastSeenUrlNodeParamRef = useRef<string>('')
  const graphPivotFallbackTimerRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null)
  const graphPivotAfterFocusTimerRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null)
  const [treeMode, setTreeMode] = useState<'graph' | 'text'>('graph')
  const [graphSearch, setGraphSearch] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [matchIdx, setMatchIdx] = useState(0)
  const [reframeToken, setReframeToken] = useState(0)
  const [nodeSearch, setNodeSearch] = useState('')
  const [findingSearch, setFindingSearch] = useState('')
  const [minSeverity, setMinSeverity] = useState<number>(1)
  const [expandedOptimizationId, setExpandedOptimizationId] = useState<string | null>(null)
  const [analyzeGuideOpen, setAnalyzeGuideOpen] = useState(readAnalyzeGuideInitialOpen)
  const [analyzeGuideKeyboardContain, setAnalyzeGuideKeyboardContain] = useState(false)
  const [analyzeGuideLiveMsg, setAnalyzeGuideLiveMsg] = useState('')
  const analyzeGuideLiveClearRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null)
  const pendingAnalyzeGuideOpenAnnRef = useRef<string | null>(null)
  const announceAnalyzeGuideCloseRef = useRef(false)
  const prevAnalyzeGuideOpenAnnRef = useRef(analyzeGuideOpen)

  const copyNode = useCopyFeedback()
  const copyHotspot = useCopyFeedback()
  const copyFinding = useCopyFeedback()
  const copyShareLink = useCopyFeedback()
  const copySuggestedExplain = useCopyFeedback()
  const lastSyncedAnalyzeQs = useRef('')
  const loadPersistedSeqRef = useRef(0)
  /** After Clear, keep guide open even if the user previously dismissed it on an empty page. */
  const skipAnalyzeEmptyGuideSyncRef = useRef(false)
  const prevAnalyzeGuideOpenRef = useRef<boolean | undefined>(undefined)
  const analyzeGuideToggleRef = useRef<HTMLButtonElement | null>(null)
  const analyzeGuideOpenRef = useRef(analyzeGuideOpen)
  const pendingAnalyzeGuideFocusTitleRef = useRef(false)
  const explicitAnalyzeGuideClosePendingRef = useRef(false)
  analyzeGuideOpenRef.current = analyzeGuideOpen

  const urlAnalysisId = searchParams.get(AnalyzeDeepLinkParam.analysis)?.trim() ?? ''
  const urlWantsGuide = useMemo(() => urlWantsWorkflowGuide(searchParams), [searchParams])
  const layoutTier = useWorkspaceLayoutTier()
  const layoutApi = useAnalyzeWorkspaceLayout(appConfig?.authEnabled ?? false)
  const { layout } = layoutApi

  const byId = useMemo(() => {
    if (!analysis) return new Map<string, AnalyzedPlanNode>()
    return new Map(analysis.nodes.map((n) => [n.nodeId, n]))
  }, [analysis])

  const childrenById = useMemo(() => {
    if (!analysis) return new Map<string, string[]>()
    return new Map(analysis.nodes.map((n) => [n.nodeId, n.childNodeIds ?? []]))
  }, [analysis])

  const rootId = analysis?.rootNodeId ?? null
  const selectedNode = selectedNodeId ? byId.get(selectedNodeId) ?? null : null

  useEffect(() => {
    let cancelled = false
    fetchAppConfig()
      .then((c) => {
        if (!cancelled) setAppConfig(c)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const suggestedExplainSql = useMemo(
    () => buildSuggestedExplainSql(queryText, explainToggles),
    [queryText, explainToggles],
  )

  useEffect(() => {
    if (!urlAnalysisId) return
    if (analysis?.analysisId === urlAnalysisId) return
    let cancelled = false
    const seq = ++loadPersistedSeqRef.current
    setLoadingPersisted(true)
    setError(null)
    ;(async () => {
      try {
        const data = await getAnalysis(urlAnalysisId)
        if (cancelled || loadPersistedSeqRef.current !== seq) return
        setAnalysis(data)
        setInput('')
        setAnalyzeRankedHandoffOrigin('link')
      } catch (e) {
        if (cancelled || loadPersistedSeqRef.current !== seq) return
        setAnalysis(null)
        setAnalyzeRankedHandoffOrigin('session')
        setError(
          e instanceof AnalysisNotFoundError
            ? e.message
            : e instanceof AccessDeniedError
              ? e.message
              : e instanceof ArtifactCorruptError || e instanceof ArtifactIncompatibleSchemaError
                ? e.message
                : e instanceof Error
                  ? e.message
                  : String(e),
        )
      } finally {
        if (!cancelled && loadPersistedSeqRef.current === seq) setLoadingPersisted(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [urlAnalysisId, analysis?.analysisId])

  const queueAnalyzeGuideLiveMsg = useCallback((text: string) => {
    if (analyzeGuideLiveClearRef.current != null) {
      globalThis.clearTimeout(analyzeGuideLiveClearRef.current)
      analyzeGuideLiveClearRef.current = null
    }
    setAnalyzeGuideLiveMsg(text)
    analyzeGuideLiveClearRef.current = globalThis.setTimeout(() => {
      setAnalyzeGuideLiveMsg('')
      analyzeGuideLiveClearRef.current = null
    }, 2800)
  }, [])

  useEffect(() => {
    return () => {
      if (analyzeGuideLiveClearRef.current != null) globalThis.clearTimeout(analyzeGuideLiveClearRef.current)
    }
  }, [])

  useEffect(() => {
    const prev = prevAnalyzeGuideOpenAnnRef.current
    prevAnalyzeGuideOpenAnnRef.current = analyzeGuideOpen
    if (!analyzeGuideOpen && prev) {
      if (announceAnalyzeGuideCloseRef.current) {
        announceAnalyzeGuideCloseRef.current = false
        queueAnalyzeGuideLiveMsg('Analyze workflow guide closed.')
      }
    } else if (analyzeGuideOpen && !prev) {
      const m = pendingAnalyzeGuideOpenAnnRef.current
      pendingAnalyzeGuideOpenAnnRef.current = null
      if (m) queueAnalyzeGuideLiveMsg(m)
    }
  }, [analyzeGuideOpen, queueAnalyzeGuideLiveMsg])

  useLayoutEffect(() => {
    openWorkflowGuideWhenUrlRequests({
      urlWantsGuide,
      setGuideOpen: setAnalyzeGuideOpen,
      pendingFocusTitleRef: pendingAnalyzeGuideFocusTitleRef,
      pendingOpenAnnRef: pendingAnalyzeGuideOpenAnnRef,
      setKeyboardContain: setAnalyzeGuideKeyboardContain,
    })
  }, [urlWantsGuide])

  useEffect(() => {
    if (urlAnalysisId.trim()) setAnalyzeGuideOpen(false)
  }, [urlAnalysisId])

  useEffect(() => {
    if (analysis) setAnalyzeGuideOpen(false)
  }, [analysis?.analysisId])

  /** Empty workspace (no snapshot): respect dismissal unless ?guide=1 forces open. */
  useEffect(() => {
    if (analysis || urlAnalysisId.trim()) return
    if (urlWantsGuide) return
    if (skipAnalyzeEmptyGuideSyncRef.current) {
      skipAnalyzeEmptyGuideSyncRef.current = false
      return
    }
    pendingAnalyzeGuideOpenAnnRef.current = null
    setAnalyzeGuideKeyboardContain(false)
    setAnalyzeGuideOpen(!readWorkflowGuideDismissed('analyze'))
  }, [analysis, urlAnalysisId, urlWantsGuide])

  /** Drop ?guide= only after an explicit close (not on first paint with guide=1). */
  useEffect(() => {
    const prev = prevAnalyzeGuideOpenRef.current
    prevAnalyzeGuideOpenRef.current = analyzeGuideOpen
    if (prev === undefined) return
    if (prev && !analyzeGuideOpen && urlWantsWorkflowGuide(searchParams)) {
      const p = new URLSearchParams(searchParams)
      p.delete(WorkflowGuideQueryParam)
      setSearchParams(p, { replace: true })
    }
  }, [analyzeGuideOpen, searchParams, setSearchParams])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isWorkflowGuideHotkey(e)) {
        e.preventDefault()
        setAnalyzeGuideOpen((was) => {
          if (!was) {
            pendingAnalyzeGuideFocusTitleRef.current = true
            pendingAnalyzeGuideOpenAnnRef.current = 'Analyze workflow guide opened.'
            queueMicrotask(() => setAnalyzeGuideKeyboardContain(true))
          }
          return true
        })
        return
      }
      if (e.key !== 'Escape' || e.defaultPrevented) return
      if (!analyzeGuideOpenRef.current) return
      if (workflowGuideHotkeyShouldIgnoreTarget(e.target)) return
      e.preventDefault()
      explicitAnalyzeGuideClosePendingRef.current = true
      announceAnalyzeGuideCloseRef.current = true
      setAnalyzeGuideOpen((prev) => {
        if (prev) writeWorkflowGuideDismissed('analyze', true)
        return false
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!analyzeGuideOpen || !pendingAnalyzeGuideFocusTitleRef.current) return
    pendingAnalyzeGuideFocusTitleRef.current = false
    const id = requestAnimationFrame(() => {
      document.getElementById(ANALYZE_WORKFLOW_GUIDE_TITLE_ID)?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(id)
  }, [analyzeGuideOpen])

  useEffect(() => {
    if (!analyzeGuideOpen) setAnalyzeGuideKeyboardContain(false)
  }, [analyzeGuideOpen])

  useEffect(() => {
    if (analyzeGuideOpen) return
    if (!explicitAnalyzeGuideClosePendingRef.current) return
    explicitAnalyzeGuideClosePendingRef.current = false
    const id = requestAnimationFrame(() => analyzeGuideToggleRef.current?.focus())
    return () => cancelAnimationFrame(id)
  }, [analyzeGuideOpen])

  const toggleAnalyzeGuide = useCallback(() => {
    setAnalyzeGuideOpen((prev) => {
      if (prev) {
        writeWorkflowGuideDismissed('analyze', true)
        explicitAnalyzeGuideClosePendingRef.current = true
        announceAnalyzeGuideCloseRef.current = true
        return false
      }
      pendingAnalyzeGuideFocusTitleRef.current = true
      pendingAnalyzeGuideOpenAnnRef.current = 'Analyze workflow guide opened.'
      queueMicrotask(() => setAnalyzeGuideKeyboardContain(true))
      return true
    })
  }, [])

  useEffect(() => {
    if (!analysis) {
      prevAnalysisIdForFocusRef.current = null
      lastSeenUrlNodeParamRef.current = ''
      setUserGraphInvestigationActive(false)
      setPlanInvestigationViaCanvas(false)
      return
    }
    const aid = analysis.analysisId
    if (prevAnalysisIdForFocusRef.current !== null && prevAnalysisIdForFocusRef.current !== aid) {
      setUserGraphInvestigationActive(false)
      setPlanInvestigationViaCanvas(false)
      lastSeenUrlNodeParamRef.current = ''
    }
    prevAnalysisIdForFocusRef.current = aid
  }, [analysis])

  useEffect(() => {
    if (!analysis) return
    const id = searchParams.get(AnalyzeDeepLinkParam.node)?.trim() ?? ''
    if (!id || !analysis.nodes.some((x) => x.nodeId === id)) return
    if (id === selectedNodeId) {
      lastSeenUrlNodeParamRef.current = id
      return
    }
    if (lastSeenUrlNodeParamRef.current === id) {
      return
    }
    lastSeenUrlNodeParamRef.current = id
    setSelectedNodeId(id)
    setUserGraphInvestigationActive(true)
    setPlanInvestigationViaCanvas(true)
  }, [analysis, analysis?.analysisId, searchParams, selectedNodeId])

  // Layout effect: keep `?analysis=` in sync with the committed analysis before paint so share/reopen
  // URLs and E2E `toHaveURL` checks see a stable bar address in the same frame as summary UI (Phase 136).
  useLayoutEffect(() => {
    if (!analysis) {
      lastSyncedAnalyzeQs.current = ''
      return
    }
    const urlNode = searchParams.get(AnalyzeDeepLinkParam.node)?.trim() ?? ''
    const resolvedNodeId =
      selectedNodeId ?? (urlNode && analysis.nodes.some((x) => x.nodeId === urlNode) ? urlNode : null)
    const next = buildAnalyzeDeepLinkSearchParams({
      analysisId: analysis.analysisId,
      nodeId: resolvedNodeId,
    })
    const nextQs = next.toString()
    const curNorm = location.search.startsWith('?') ? location.search.slice(1) : location.search
    if (nextQs === curNorm) {
      lastSyncedAnalyzeQs.current = nextQs
      return
    }
    if (nextQs === lastSyncedAnalyzeQs.current) return
    lastSyncedAnalyzeQs.current = nextQs
    setSearchParams(next, { replace: true })
  }, [analysis, analysis?.analysisId, selectedNodeId, location.search, searchParams, setSearchParams])

  function nodeLabel(n: AnalyzedPlanNode) {
    return nodeShortLabel(n, byId)
  }

  const filteredFindings = useMemo(() => {
    if (!analysis) return []
    const q = findingSearch.trim().toLowerCase()
    return analysis.findings.filter((f) => {
      if (f.severity < minSeverity) return false
      if (!q) return true
      const hay = `${f.title} ${f.summary} ${f.ruleId}`.toLowerCase()
      return hay.includes(q)
    })
  }, [analysis, findingSearch, minSeverity])

  const analyzeTriageBundle = useMemo(() => (analysis ? buildAnalyzeTriageBundle(analysis) : null), [analysis])

  const exportUsesSnapshot = useMemo(() => Boolean(analysis && !input.trim()), [analysis, input])

  useEffect(() => {
    if (!exportAnalyzeHint) return
    const t = window.setTimeout(() => setExportAnalyzeHint(null), 6500)
    return () => window.clearTimeout(t)
  }, [exportAnalyzeHint])
  const primaryTriageFindingId = analyzeTriageBundle?.takeaway?.primaryFindingId ?? null
  const triageFocusNodeId = analyzeTriageBundle?.takeaway?.focusNodeId ?? null
  const primaryFindingNodeIds = useMemo(() => {
    if (!analysis || !primaryTriageFindingId) return null
    const f = analysis.findings.find((x) => x.findingId === primaryTriageFindingId)
    return f?.nodeIds ?? null
  }, [analysis, primaryTriageFindingId])

  const triagePrimaryRoute = useMemo((): 'finding' | 'step' | 'overview' => {
    const t = analyzeTriageBundle?.takeaway
    if (!t) return 'overview'
    if (t.primaryFindingId) return 'finding'
    if (t.focusNodeId) return 'step'
    return 'overview'
  }, [analyzeTriageBundle])

  const findingsForSelectedNode = useMemo(() => {
    if (!analysis || !selectedNodeId) return []
    return rankedFindingsForNode(analysis.findings, selectedNodeId)
  }, [analysis, selectedNodeId])

  /** Canvas-led graph investigation with multiple local citations — graph band owns Ranked branching; shelf stays contextual. */
  const graphBandBranchesRanked = Boolean(
    userGraphInvestigationActive && selectedNodeId && planInvestigationViaCanvas && findingsForSelectedNode.length >= 2,
  )

  /** Phase 155–156: intentional local investigation — Ranked + selected detail return to the same plan issue band (graph or text tree). */
  const showAnalyzeLiveThreadReturn = shouldShowAnalyzeLiveThreadReturn({
    selectedNodeId,
    userGraphInvestigationActive,
  })

  const canvasSessionRankedFindingId =
    planInvestigationViaCanvas && selectedNodeId ? (graphBandRankedPickByNodeId[selectedNodeId] ?? null) : null

  /** Phase 146: strongest local citation unless canvas session has a valid remembered graph-band pick. */
  const activeLocalThread = useMemo(
    () => resolveActiveLocalThread(findingsForSelectedNode, canvasSessionRankedFindingId),
    [findingsForSelectedNode, canvasSessionRankedFindingId],
  )

  /** Phase 149: global Start here is demoted vs graph local thread — lower-band cues must not reassert it as the live thread. */
  const summaryTriageDemoted = useMemo(
    () =>
      shouldSuppressSelectedNodeTriageContinuityCue({
        chosenThreadOverridesStrongest: activeLocalThread?.chosenOverridesStrongest ?? false,
        activeLocalFindingId: activeLocalThread?.activeFindingId ?? null,
        triagePrimaryFindingId: primaryTriageFindingId,
      }),
    [activeLocalThread?.activeFindingId, activeLocalThread?.chosenOverridesStrongest, primaryTriageFindingId],
  )

  useEffect(() => {
    const id = analysis?.analysisId
    if (!id) return
    if (graphBandPickAnalysisIdRef.current === id) return
    graphBandPickAnalysisIdRef.current = id
    setGraphBandRankedPickByNodeId({})
  }, [analysis?.analysisId])

  const sortedOptimizationSuggestions = useMemo(() => {
    const raw = analysis?.optimizationSuggestions ?? []
    const norm = normalizeOptimizationSuggestionsForDisplay(raw)
    return sortSuggestionsForLeverage(norm)
  }, [analysis])

  const relatedOptimizationForSelectedNode = useMemo((): OptimizationSuggestion | null => {
    if (!sortedOptimizationSuggestions.length || !selectedNodeId) return null
    const hits = sortedOptimizationSuggestions.filter((s) => (s.targetNodeIds ?? []).includes(selectedNodeId))
    return sortSuggestionsForLeverage(hits)[0] ?? null
  }, [sortedOptimizationSuggestions, selectedNodeId])

  const topLeverageSuggestionId = sortedOptimizationSuggestions[0]?.suggestionId ?? null
  const relatedOptimizationIsTopLeverage = Boolean(
    topLeverageSuggestionId && relatedOptimizationForSelectedNode?.suggestionId === topLeverageSuggestionId,
  )
  const relatedOptimizationAlignsTriage = Boolean(
    relatedOptimizationForSelectedNode &&
      suggestionAlignsWithAnalyzeTriage(relatedOptimizationForSelectedNode, {
        primaryFindingId: primaryTriageFindingId,
        triageFocusNodeId,
        primaryFindingNodeIds,
      }),
  )

  const scrollToPrimaryFindingRow = useCallback(() => {
    if (!primaryTriageFindingId || typeof document === 'undefined') return
    const id = primaryTriageFindingId
    const run = () => {
      scrollAnalyzeRankedRegionIntoView({ block: 'start' })
      const root = document.getElementById(ANALYZE_RANKED_FINDINGS_ANCHOR_ID)
      if (!root) return
      const row = queryRankedFindingRow(root, id)
      if (row instanceof HTMLElement) row.scrollIntoView(scrollIntoViewOptionsForUser({ block: 'center', inline: 'nearest' }))
    }
    if (!layout.visibility.findings) {
      layoutApi.setVisibility('findings', true)
      scrollAnalyzeRankedRegionIntoViewWithRetry({ block: 'start', maxAttempts: 16, onArrived: run })
      return
    }
    run()
  }, [primaryTriageFindingId, layout.visibility.findings, layoutApi])

  const graph = useMemo(() => {
    if (!analysis) return null
    return buildAnalyzeGraph(analysis)
  }, [analysis])

  const graphView = useMemo(() => {
    if (!graph) return null
    return applyGraphView(graph, { collapsed, searchTerm: graphSearch }, selectedNodeId)
  }, [graph, collapsed, graphSearch, selectedNodeId])

  const graphHits = graphView?.hits ?? []

  const selectNodeFromTextTree = useCallback((id: string | null) => {
    setGraphPivotFindingId(null)
    setGraphPivotFromIssueBand(false)
    setGraphPivotLocalCitationCount(0)
    setGraphPivotFromIssueBandNonPrimary(false)
    setPlanInvestigationViaCanvas(false)
    setSelectedNodeId(id)
    setUserGraphInvestigationActive(id != null)
  }, [])

  const rememberCanvasGraphBandPick = useCallback(
    (findingId: string) => {
      if (!selectedNodeId || !planInvestigationViaCanvas) return
      setGraphBandRankedPickByNodeId((prev) => ({ ...prev, [selectedNodeId]: findingId }))
    },
    [selectedNodeId, planInvestigationViaCanvas],
  )

  const focusFindingInList = useCallback(
    (findingId: string, opts?: AnalyzeGraphRankedHandoffOpts) => {
      if (!layout.visibility.findings) {
        layoutApi.setVisibility('findings', true)
      }
      setGraphPivotFromIssueBand(Boolean(opts?.fromGraphIssueBand))
      setGraphPivotLocalCitationCount(
        opts?.fromGraphIssueBand && typeof opts.graphPivotLocalCitationCount === 'number'
          ? opts.graphPivotLocalCitationCount
          : 0,
      )
      setGraphPivotFromIssueBandNonPrimary(Boolean(opts?.fromGraphIssueBand && opts?.graphPivotFromIssueBandNonPrimary))
      if (opts?.fromGraphIssueBand && selectedNodeId && planInvestigationViaCanvas) {
        rememberCanvasGraphBandPick(findingId)
      }
      setGraphPivotFindingId(findingId)
    },
    [layout.visibility.findings, layoutApi, selectedNodeId, planInvestigationViaCanvas, rememberCanvasGraphBandPick],
  )

  /** Phase 150–155: demoted summary + Ranked/selected return paths — reveal workspace if hidden, then land on the live plan issue band. */
  const jumpToPlanIssueBand = useCallback(() => {
    if (!layout.visibility.workspace) {
      layoutApi.setVisibility('workspace', true)
    }
    scrollAnalyzePlanIssueBandIntoViewWithRetry({ block: 'nearest', maxAttempts: 16 })
  }, [layout.visibility.workspace, layoutApi])

  /** Phase 150–152: local thread → Ranked deep evidence (reveals Findings column if layout-hidden). */
  const jumpToRankedForActiveThread = useCallback(() => {
    const fid = activeLocalThread?.activeFindingId ?? null
    const strongest = findingsForSelectedNode[0]?.findingId
    const localCount = findingsForSelectedNode.length
    const canvasThread =
      Boolean(selectedNodeId && userGraphInvestigationActive && planInvestigationViaCanvas) && localCount >= 2
    const nonPrimary = Boolean(
      fid && strongest && fid !== strongest && localCount >= 2 && (activeLocalThread?.chosenOverridesStrongest ?? false),
    )
    if (!layout.visibility.findings) {
      layoutApi.setVisibility('findings', true)
    }
    scrollAnalyzeRankedRegionIntoViewWithRetry({
      block: 'start',
      maxAttempts: 16,
      onArrived: () => {
        if (!fid) return
        focusFindingInList(
          fid,
          canvasThread
            ? {
                fromGraphIssueBand: true,
                graphPivotLocalCitationCount: localCount,
                graphPivotFromIssueBandNonPrimary: nonPrimary || undefined,
              }
            : undefined,
        )
      },
    })
  }, [
    layout.visibility.findings,
    layoutApi,
    activeLocalThread?.activeFindingId,
    activeLocalThread?.chosenOverridesStrongest,
    focusFindingInList,
    findingsForSelectedNode,
    selectedNodeId,
    userGraphInvestigationActive,
    planInvestigationViaCanvas,
  ])

  const clearGraphPivotTimers = useCallback(() => {
    if (graphPivotFallbackTimerRef.current != null) {
      window.clearTimeout(graphPivotFallbackTimerRef.current)
      graphPivotFallbackTimerRef.current = null
    }
    if (graphPivotAfterFocusTimerRef.current != null) {
      window.clearTimeout(graphPivotAfterFocusTimerRef.current)
      graphPivotAfterFocusTimerRef.current = null
    }
  }, [])

  /** Phase 128: clear pivot cue 4.2s after ranked row actually receives focus (not from open action alone). */
  const onGraphPivotFocusArrived = useCallback(() => {
    if (graphPivotFallbackTimerRef.current != null) {
      window.clearTimeout(graphPivotFallbackTimerRef.current)
      graphPivotFallbackTimerRef.current = null
    }
    if (graphPivotAfterFocusTimerRef.current != null) {
      window.clearTimeout(graphPivotAfterFocusTimerRef.current)
    }
    graphPivotAfterFocusTimerRef.current = window.setTimeout(() => {
      setGraphPivotFindingId(null)
      graphPivotAfterFocusTimerRef.current = null
    }, 4200)
  }, [])

  useEffect(() => {
    if (!graphPivotFindingId) {
      setGraphPivotFromIssueBand(false)
      setGraphPivotLocalCitationCount(0)
      setGraphPivotFromIssueBandNonPrimary(false)
      clearGraphPivotTimers()
      return
    }
    if (graphPivotFallbackTimerRef.current != null) {
      window.clearTimeout(graphPivotFallbackTimerRef.current)
      graphPivotFallbackTimerRef.current = null
    }
    graphPivotFallbackTimerRef.current = window.setTimeout(() => {
      setGraphPivotFindingId(null)
      graphPivotFallbackTimerRef.current = null
    }, 6000)
    return () => {
      if (graphPivotFallbackTimerRef.current != null) {
        window.clearTimeout(graphPivotFallbackTimerRef.current)
        graphPivotFallbackTimerRef.current = null
      }
    }
  }, [graphPivotFindingId, clearGraphPivotTimers])

  const jumpToNodeId = useCallback(
    (id: string) => {
      if (graph) setCollapsed((prev) => revealPath(prev, graph, id))
      const idx = graphHits.findIndex((h) => h.nodeId === id)
      if (idx >= 0) setMatchIdx(idx)
      setSelectedNodeId(id)
      setGraphPivotFindingId(null)
      setGraphPivotFromIssueBand(false)
      setGraphPivotLocalCitationCount(0)
      setGraphPivotFromIssueBandNonPrimary(false)
      setPlanInvestigationViaCanvas(true)
      setUserGraphInvestigationActive(true)
    },
    [graph, graphHits],
  )

  /** Phase 138–152: primary plan action — land users on timings/I/O without re-reading Ranked first. Phase 155–156: shared reveal + late-mount scroll retry. */
  const openSelectedNodeDetailFromGraph = useCallback(() => {
    revealWorkspaceAndSelectedForDetail({
      layoutApi,
      visibility: {
        workspace: layout.visibility.workspace,
        selectedNode: layout.visibility.selectedNode,
      },
    })
    afterAnalyzeWorkspaceColumnReveal(() => {
      scrollAnalyzeSelectedNodeDetailIntoViewWithRetry({ maxAttempts: 16 })
    })
  }, [layout.visibility.workspace, layout.visibility.selectedNode, layoutApi])

  function selectGraphHit(i: number) {
    if (!graphHits.length) return
    const idx = ((i % graphHits.length) + graphHits.length) % graphHits.length
    const id = graphHits[idx]!.nodeId
    jumpToNodeId(id)
  }

  function stripAnalyzeUrlParams() {
    const p = new URLSearchParams(location.search)
    p.delete(AnalyzeDeepLinkParam.analysis)
    p.delete(AnalyzeDeepLinkParam.node)
    lastSyncedAnalyzeQs.current = ''
    setSearchParams(p, { replace: true })
  }

  function loadAnalyzeExampleAndRun(id: AnalyzePlanExampleId) {
    const ex = getAnalyzePlanExample(id)
    if (!ex) return
    setInput(ex.jsonText)
    void onAnalyze(ex.jsonText)
  }

  async function onAnalyze(overridePlanText?: string) {
    const planBody = (overridePlanText ?? input).trim()
    setError(null)
    setLoading(true)
    setAnalyzeRankedHandoffOrigin('session')
    const nodeHint = searchParams.get(AnalyzeDeepLinkParam.node)?.trim() ?? ''
    stripAnalyzeUrlParams()
    loadPersistedSeqRef.current += 1
    setGraphBandRankedPickByNodeId({})
    graphBandPickAnalysisIdRef.current = null
    setAnalysis(null)
    setSelectedNodeId(null)
    setGraphPivotFindingId(null)
    setGraphPivotFromIssueBand(false)
    setGraphPivotLocalCitationCount(0)
    setGraphPivotFromIssueBandNonPrimary(false)
    setPlanInvestigationViaCanvas(false)
    setUserGraphInvestigationActive(false)
    try {
      const result = await analyzePlanWithQuery(
        planBody,
        queryText,
        sendExplainMetadata
          ? {
              options: {
                format: 'json',
                analyze: explainToggles.analyze,
                verbose: explainToggles.verbose,
                buffers: explainToggles.buffers,
                costs: explainToggles.costs,
              },
              sourceExplainCommand: recordedExplainCommand.trim() || null,
            }
          : undefined,
      )
      setAnalysis(result)
      if (nodeHint && result.nodes.some((x) => x.nodeId === nodeHint)) {
        setSelectedNodeId(nodeHint)
        setUserGraphInvestigationActive(true)
        setPlanInvestigationViaCanvas(true)
      } else {
        setSelectedNodeId(result.rootNodeId)
        setUserGraphInvestigationActive(false)
        setPlanInvestigationViaCanvas(false)
      }
    } catch (e) {
      if (e instanceof PlanParseError) {
        const parts = [e.message, e.hint].filter((x) => x && String(x).trim().length)
        setError(parts.join(' '))
      } else {
        setError(e instanceof Error ? e.message : String(e))
      }
    } finally {
      setLoading(false)
    }
  }

  const onExport = useCallback(
    async (kind: 'md' | 'html' | 'json') => {
      if (!analysis) return
      setExportAnalyzeBusyKind(kind)
      setExportAnalyzeHint(null)
      const takeaway = analyzeTriageBundle?.takeaway ?? null
      const fromSavedLink = !input.trim()
      try {
        if (kind === 'md') {
          const r = await exportMarkdown(analysis)
          downloadText(`autopsy-${r.analysisId}.md`, markdownTriagePreamble(takeaway) + r.markdown, 'text/markdown')
        } else if (kind === 'html') {
          const r = await exportHtml(analysis)
          downloadText(`autopsy-${r.analysisId}.html`, injectTriageIntoHtml(r.html, takeaway), 'text/html')
        } else {
          const r = await exportJson(analysis)
          downloadText(
            `autopsy-${r.analysisId}.json`,
            JSON.stringify(jsonExportWithTriageEnvelope(r, takeaway), null, 2),
            'application/json',
          )
        }
        setExportAnalyzeHint(
          exportDownloadSuccessHint(fromSavedLink ? 'snapshot' : 'fromPlanText', {
            restoredFromLink: fromSavedLink && analyzeRankedHandoffOrigin === 'link',
          }),
        )
      } catch (e) {
        setExportAnalyzeHint(e instanceof Error ? e.message : String(e))
      } finally {
        setExportAnalyzeBusyKind(null)
      }
    },
    [analysis, analyzeTriageBundle, input, analyzeRankedHandoffOrigin],
  )

  function onClear() {
    setInput('')
    setAnalysis(null)
    setError(null)
    setAnalyzeRankedHandoffOrigin('session')
    setSelectedNodeId(null)
    setGraphPivotFindingId(null)
    setGraphPivotFromIssueBand(false)
    setGraphPivotLocalCitationCount(0)
    setGraphPivotFromIssueBandNonPrimary(false)
    setGraphBandRankedPickByNodeId({})
    graphBandPickAnalysisIdRef.current = null
    setPlanInvestigationViaCanvas(false)
    setUserGraphInvestigationActive(false)
    loadPersistedSeqRef.current += 1
    skipAnalyzeEmptyGuideSyncRef.current = true
    setAnalyzeGuideOpen(true)
    const p = new URLSearchParams(location.search)
    p.delete(AnalyzeDeepLinkParam.node)
    p.delete(AnalyzeDeepLinkParam.analysis)
    lastSyncedAnalyzeQs.current = ''
    setSearchParams(p, { replace: true })
  }

  const visibleLower = layout.lowerBandOrder.filter((col) => {
    if (col === 'findings') return layout.visibility.findings
    if (col === 'suggestions') return layout.visibility.suggestions
    return layout.visibility.selectedNode
  })

  /**
   * Lower band reading order.
   * Phase 132 (narrow): findings → suggestions → selected for continuation reading.
   * Phase 165 (active thread): selected node first (operator readout = step 2 after graph issue band), then findings, then deferred suggestions.
   */
  const visibleLowerReadingOrder = useMemo(() => {
    if (userGraphInvestigationActive && selectedNodeId) {
      const threadOrder: AnalyzeLowerBandColumnId[] = ['selectedNode', 'findings', 'suggestions']
      return threadOrder.filter((c) => visibleLower.includes(c))
    }
    if (layoutTier !== 'narrow') return visibleLower
    const rank: Record<AnalyzeLowerBandColumnId, number> = {
      findings: 0,
      suggestions: 1,
      selectedNode: 2,
    }
    return [...visibleLower].sort((a, b) => rank[a] - rank[b])
  }, [layoutTier, visibleLower, userGraphInvestigationActive, selectedNodeId])

  function lowerBandFallback(col: AnalyzeLowerBandColumnId) {
    if (col === 'findings') return <LowerBandPanelSkeleton title="Findings" eyebrow="Loading" lines={6} />
    if (col === 'suggestions') return <LowerBandPanelSkeleton title="Optimization suggestions" eyebrow="Loading" lines={5} />
    return <LowerBandPanelSkeleton title="Selected node" eyebrow="Loading" lines={5} />
  }

  function renderLowerColumn(col: AnalyzeLowerBandColumnId) {
    if (!analysis) return null
    if (col === 'findings' && layout.visibility.findings) {
      return (
        <AnalyzeFindingsPanel
          findingSearch={findingSearch}
          setFindingSearch={setFindingSearch}
          minSeverity={minSeverity}
          setMinSeverity={setMinSeverity}
          filteredFindings={filteredFindings}
          selectedNodeId={selectedNodeId}
          primaryTriageFindingId={primaryTriageFindingId}
          graphPivotFindingId={graphPivotFindingId}
          jumpToNodeId={jumpToNodeId}
          byId={byId}
          copyFinding={copyFinding}
          analysisId={analysis.analysisId}
          rankedHandoffOrigin={analyzeRankedHandoffOrigin}
          onGraphPivotFocusArrived={onGraphPivotFocusArrived}
          rankedDepthLayout={Boolean(userGraphInvestigationActive && selectedNodeId)}
          rankedSuppressIntro={Boolean(userGraphInvestigationActive && selectedNodeId)}
          graphPivotFromIssueBand={graphPivotFromIssueBand}
          graphPivotLocalCitationCount={graphPivotLocalCitationCount}
          graphPivotFromIssueBandNonPrimary={graphPivotFromIssueBandNonPrimary}
          summaryTriageDemoted={summaryTriageDemoted}
          onJumpRankedForActiveThread={summaryTriageDemoted ? jumpToRankedForActiveThread : undefined}
          onReturnToLiveThread={showAnalyzeLiveThreadReturn ? jumpToPlanIssueBand : undefined}
        />
      )
    }
    if (col === 'suggestions' && layout.visibility.suggestions) {
      return (
        <AnalyzeOptimizationSuggestionsPanel
          sortedOptimizationSuggestions={sortedOptimizationSuggestions}
          expandedOptimizationId={expandedOptimizationId}
          setExpandedOptimizationId={setExpandedOptimizationId}
          jumpToNodeId={jumpToNodeId}
          byId={byId}
          nodeLabel={nodeLabel}
          bottlenecks={analysis.summary.bottlenecks ?? undefined}
          analysisId={analysis.analysisId}
          primaryTriageFindingId={primaryTriageFindingId}
          triageFocusNodeId={triageFocusNodeId}
          primaryFindingNodeIds={primaryFindingNodeIds ?? undefined}
          compactBandIntro={Boolean(userGraphInvestigationActive && selectedNodeId)}
          summaryTriageDemoted={summaryTriageDemoted}
        />
      )
    }
    if (col === 'selectedNode' && layout.visibility.selectedNode) {
      return (
        <AnalyzeSelectedNodePanel
          analysis={analysis}
          selectedNode={selectedNode}
          selectedNodeId={selectedNodeId}
          byId={byId}
          findingsForSelectedNode={findingsForSelectedNode}
          relatedOptimizationForSelectedNode={relatedOptimizationForSelectedNode}
          appConfig={appConfig}
          locationPathname={location.pathname}
          copyNode={copyNode}
          copyShareLink={copyShareLink}
          nodeLabel={nodeLabel}
          triageFocusNodeId={triageFocusNodeId}
          triagePrimaryFindingId={primaryTriageFindingId}
          shareLinkStartHereHeadline={analyzeTriageBundle?.takeaway?.headline ?? null}
          relatedOptimizationIsTopLeverage={relatedOptimizationIsTopLeverage}
          relatedOptimizationAlignsTriage={relatedOptimizationAlignsTriage}
          onFocusFindingInList={focusFindingInList}
          localEvidencePrimaryInWorkspace={
            layout.visibility.workspace && layout.visibility.selectedNode && userGraphInvestigationActive
          }
          graphBandHandlesRankedChoice={graphBandBranchesRanked}
          graphBandRemembersWriteupPick={graphBandBranchesRanked}
          chosenThreadOverridesStrongest={activeLocalThread?.chosenOverridesStrongest ?? false}
          activeLocalFindingId={activeLocalThread?.activeFindingId ?? null}
          onReturnToPlanIssueBand={showAnalyzeLiveThreadReturn ? jumpToPlanIssueBand : undefined}
          threadStagePrimaryNext={Boolean(userGraphInvestigationActive && selectedNodeId)}
        />
      )
    }
    return null
  }

  return (
    <div
      className="pqat-page pqat-stack"
      style={{ gap: 18 }}
      data-pqat-analyze-graph-investigation={userGraphInvestigationActive ? 'active' : 'idle'}
      data-pqat-analyze-investigation-via={
        !userGraphInvestigationActive ? 'none' : planInvestigationViaCanvas ? 'canvas' : 'text'
      }
      data-pqat-analyze-investigation-stage={userGraphInvestigationActive && selectedNodeId ? 'thread' : 'browse'}
    >
      <div
        className="pqat-srOnly"
        aria-live="polite"
        aria-atomic="true"
        data-testid="analyze-workflow-guide-announcer"
      >
        {analyzeGuideLiveMsg}
      </div>
      <WorkflowGuideBar
        expanded={analyzeGuideOpen}
        onToggle={toggleAnalyzeGuide}
        toggleCollapsedLabel="How to use Analyze"
        toggleExpandedLabel="Hide guide"
        hint="Instructional layer—not findings or plan narrative."
        keyboardHint="Press ? to reopen anytime (not while typing in a field). Add ?guide=1 to the URL for a guided entry point."
        toggleRef={analyzeGuideToggleRef}
        toggleTitle="Press ? to reopen help when focus is not in a text field. Esc closes the guide."
        testId="analyze-workflow-guide-bar"
        panelId={ANALYZE_GUIDE_PANEL_ID}
      />
      {analyzeGuideOpen ? (
        <AnalyzeWorkflowGuide
          panelId={ANALYZE_GUIDE_PANEL_ID}
          testId="analyze-workflow-guide-panel"
          keyboardContain={analyzeGuideKeyboardContain}
          examplePicker={
            <TryAnalyzeExampleChips
              variant="help"
              examples={ANALYZE_PLAN_EXAMPLES}
              disabled={loading || loadingPersisted}
              onSelect={loadAnalyzeExampleAndRun}
            />
          }
        />
      ) : null}
      {!layout.visibility.capture ? (
        <div
          className="pqat-panel pqat-panel--tool"
          style={{
            padding: 12,
            borderStyle: 'dashed',
            fontSize: 13,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span className="pqat-hint" style={{ margin: 0 }}>
            Plan capture is hidden.
          </span>
          <button type="button" className="pqat-btn pqat-btn--sm pqat-btn--primary" onClick={() => layoutApi.setVisibility('capture', true)}>
            Show input
          </button>
        </div>
      ) : (
        <AnalyzeCapturePanel
          input={input}
          setInput={setInput}
          queryText={queryText}
          setQueryText={setQueryText}
          explainToggles={explainToggles}
          setExplainToggles={setExplainToggles}
          sendExplainMetadata={sendExplainMetadata}
          setSendExplainMetadata={setSendExplainMetadata}
          recordedExplainCommand={recordedExplainCommand}
          setRecordedExplainCommand={setRecordedExplainCommand}
          suggestedExplainSql={suggestedExplainSql}
          copySuggestedExplain={copySuggestedExplain}
          onAnalyze={() => void onAnalyze()}
          onClear={onClear}
          onExport={onExport}
          loading={loading}
          loadingPersisted={loadingPersisted}
          analysis={analysis}
          exportAnalyzeBusyKind={exportAnalyzeBusyKind}
          exportAnalyzeHint={exportAnalyzeHint}
          exportUsesSnapshot={exportUsesSnapshot}
          error={error}
          examplePicker={
            <TryAnalyzeExampleChips
              examples={ANALYZE_PLAN_EXAMPLES}
              disabled={loading || loadingPersisted}
              onSelect={loadAnalyzeExampleAndRun}
            />
          }
        />
      )}

      {analysis && !layout.visibility.summary && summaryTriageDemoted ? (
        <div className="pqat-hiddenRegionRecovery" data-testid="analyze-summary-hidden-recovery-cue">
          <p className="pqat-hint pqat-hint--tight">
            Summary hidden — <strong>Show summary</strong> for graph / Ranked moves.
          </p>
          <button type="button" className="pqat-btn pqat-btn--sm pqat-btn--ghost" onClick={() => layoutApi.setVisibility('summary', true)}>
            Show summary
          </button>
        </div>
      ) : null}

      {analysis && layout.visibility.summary && analyzeTriageBundle ? (
        <AnalyzeSummaryCard
          analysis={analysis}
          triageBundle={analyzeTriageBundle}
          stickyTriageNarrow={layoutTier === 'narrow'}
          appConfig={appConfig}
          sendExplainMetadata={sendExplainMetadata}
          selectedNodeId={selectedNodeId}
          investigationChromeQuiet={userGraphInvestigationActive}
          chosenThreadOverridesStrongest={activeLocalThread?.chosenOverridesStrongest ?? false}
          activeLocalFindingId={activeLocalThread?.activeFindingId ?? null}
          triagePrimaryFindingId={primaryTriageFindingId}
          locationPathname={location.pathname}
          copyShareLink={copyShareLink}
          setAnalysis={setAnalysis}
          jumpToNodeId={jumpToNodeId}
          onJumpToPlanIssueBand={summaryTriageDemoted ? jumpToPlanIssueBand : undefined}
          onJumpRankedDeepEvidence={summaryTriageDemoted ? jumpToRankedForActiveThread : undefined}
          workspacePanelVisible={layout.visibility.workspace}
          onRevealWorkspace={() => layoutApi.setVisibility('workspace', true)}
        />
      ) : null}

      {analysis && layout.visibility.workspace ? (
        <div
          className={
            layoutTier !== 'narrow' && layout.visibility.guide
              ? 'pqat-analyzeWorkspaceRow pqat-analyzeWorkspaceRow--paired'
              : 'pqat-analyzeWorkspaceRow'
          }
          style={{
            display: 'grid',
            gridTemplateColumns:
              layoutTier !== 'narrow' && layout.visibility.guide
                ? userGraphInvestigationActive && selectedNodeId
                  ? layoutTier === 'wide'
                    ? 'minmax(0, 1.2fr) minmax(220px, min(26vw, 380px))'
                    : 'minmax(0, 1.08fr) minmax(220px, min(30vw, 360px))'
                  : layoutTier === 'wide'
                    ? 'minmax(0, 1.12fr) minmax(280px, min(32vw, 520px))'
                    : 'minmax(0, 0.95fr) minmax(260px, 38%)'
                : '1fr',
            gap: 18,
            alignItems: 'stretch',
          }}
          aria-label="Analyze workspace"
          data-pqat-analyze-workspace-focus={userGraphInvestigationActive && selectedNodeId ? '1' : undefined}
        >
          <AnalyzePlanWorkspacePanel
            layoutApi={layoutApi}
            pairedWithGuide={layoutTier !== 'narrow' && layout.visibility.guide}
            analysis={analysis}
            treeMode={treeMode}
            setTreeMode={setTreeMode}
            nodeSearch={nodeSearch}
            setNodeSearch={setNodeSearch}
            graph={graph}
            graphView={graphView}
            graphHits={graphHits}
            graphSearch={graphSearch}
            setGraphSearch={setGraphSearch}
            setMatchIdx={setMatchIdx}
            matchIdx={matchIdx}
            selectGraphHit={selectGraphHit}
            jumpToNodeId={jumpToNodeId}
            findingsForSelectedNode={findingsForSelectedNode}
            onSeeFindingInRankedList={focusFindingInList}
            selectedNodeId={selectedNodeId}
            setSelectedNodeId={selectNodeFromTextTree}
            collapsed={collapsed}
            setCollapsed={setCollapsed}
            reframeToken={reframeToken}
            setReframeToken={setReframeToken}
            childrenById={childrenById}
            rootId={rootId}
            nodeLabel={nodeLabel}
            showSkipToRankedFindings={layout.visibility.findings && !!selectedNodeId}
            rankedFindingsColumnVisible={layout.visibility.findings}
            selectedNodeColumnVisible={layout.visibility.selectedNode}
            onOpenSelectedDetail={openSelectedNodeDetailFromGraph}
            investigationChromeQuiet={userGraphInvestigationActive}
            planInvestigationViaCanvas={planInvestigationViaCanvas}
            suppressWorkspaceRankedRowButtons={graphBandBranchesRanked}
            sessionRankedFindingId={canvasSessionRankedFindingId}
            onSessionRankedFindingPick={rememberCanvasGraphBandPick}
            activeLocalFindingId={activeLocalThread?.activeFindingId ?? null}
            chosenThreadOverridesStrongest={activeLocalThread?.chosenOverridesStrongest ?? false}
          />
          {layout.visibility.guide ? (
            <AnalyzePlanGuideRail
              analysis={analysis}
              guideSectionOrder={layout.guideSectionOrder}
              byId={byId}
              selectedNode={selectedNode}
              selectedNodeId={selectedNodeId}
              findingsForSelectedNode={findingsForSelectedNode}
              filteredFindings={filteredFindings}
              sortedOptimizationSuggestions={sortedOptimizationSuggestions}
              jumpToNodeId={jumpToNodeId}
              copyHotspot={copyHotspot}
              nodeLabel={nodeLabel}
              railThreadStage={Boolean(userGraphInvestigationActive && selectedNodeId)}
              railLayout={layoutTier !== 'narrow' ? 'besideWorkspace' : 'stacked'}
              triageEcho={
                analyzeTriageBundle?.takeaway
                  ? {
                      scanLabels: filterTriageEchoScanLabels(
                        analyzeTriageBundle.scanSignals.map((s) => s.label),
                        analyzeTriageBundle.takeaway,
                      ),
                      primaryFindingId: primaryTriageFindingId,
                      triagePrimaryRoute,
                    }
                  : null
              }
              onScrollToPrimaryFinding={
                triagePrimaryRoute === 'finding' && primaryTriageFindingId ? scrollToPrimaryFindingRow : undefined
              }
              onJumpTriageFocusInPlan={
                triagePrimaryRoute === 'step' && triageFocusNodeId
                  ? () => jumpToNodeId(triageFocusNodeId)
                  : undefined
              }
              railDigestMode={layoutTier !== 'narrow' && userGraphInvestigationActive && !!selectedNodeId}
              foldTriageEcho={Boolean(userGraphInvestigationActive && selectedNodeId)}
              activeLocalFindingId={activeLocalThread?.activeFindingId ?? null}
              chosenThreadOverridesStrongest={activeLocalThread?.chosenOverridesStrongest ?? false}
            />
          ) : null}
        </div>
      ) : null}

      {analysis ? (
        <div
          className={[
            'pqat-analyzeLowerBand',
            'pqat-analyzeLowerBand--progressiveDepth',
            userGraphInvestigationActive && selectedNodeId ? 'pqat-analyzeLowerBand--threadFocus' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          data-pqat-analyze-lower-band={userGraphInvestigationActive && selectedNodeId ? 'graph-focus' : 'default'}
          data-pqat-lower-band-stage={userGraphInvestigationActive && selectedNodeId ? 'thread' : 'browse'}
          data-pqat-lower-band-depth="progressive"
          style={{
            display: 'grid',
            gridTemplateColumns:
              visibleLower.length <= 1
                ? '1fr'
                : layoutTier === 'wide'
                  ? visibleLower.map(() => 'minmax(0, 1fr)').join(' ')
                  : 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
            gap: 12,
            alignItems: 'start',
          }}
          aria-label="Findings and node detail"
        >
          {visibleLower.length === 0 ? (
            <div className="pqat-panel pqat-panel--tool pqat-hint" style={{ padding: 14, fontSize: 13, margin: 0 }}>
              Findings, suggestions, and selected-node panels are hidden. Open <b>Customize workspace</b> in Plan workspace to show them again.
            </div>
          ) : (
            visibleLowerReadingOrder.map((col) => (
              <div
                key={col}
                style={{ minWidth: 0 }}
                data-pqat-lower-band-col={col}
                data-pqat-lower-band-primary-next={
                  userGraphInvestigationActive && selectedNodeId && col === 'selectedNode' ? '1' : undefined
                }
                data-pqat-lower-band-quiet={
                  userGraphInvestigationActive && selectedNodeId && (col === 'suggestions' || col === 'findings')
                    ? '1'
                    : undefined
                }
              >
                <Suspense fallback={lowerBandFallback(col)}>{renderLowerColumn(col)}</Suspense>
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
