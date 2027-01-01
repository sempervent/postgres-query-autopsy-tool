import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { waitForAnalyzeAppReady } from './waitForLazyApp'
import { ANALYZE_PLAN_EXAMPLES } from '../examples/analyzePlanExamples'
import { AnalysisNotFoundError, analyzePlanWithQuery, PlanParseError } from '../api/client'
import { ANALYZE_WORKSPACE_LOCAL_STORAGE_KEY } from '../analyzeWorkspace/analyzeWorkspaceStorage'
import { ANALYZE_SELECTED_NODE_ANCHOR_ID } from '../presentation/analyzeWayfindingAnchors'
import '../components/analyze/AnalyzeOptimizationSuggestionsPanel'

const { getAnalysisMock, fetchAppConfigMock } = vi.hoisted(() => ({
  getAnalysisMock: vi.fn(),
  fetchAppConfigMock: vi.fn(),
}))

const mockAnalysis = {
  analysisId: 'a1',
  rootNodeId: 'n0',
  queryText: null as string | null,
  nodes: [
    {
      nodeId: 'n0',
      parentNodeId: null as string | null,
      childNodeIds: ['n1'],
      node: { nodeType: 'Hash Join' },
      metrics: {},
    },
    {
      nodeId: 'n1',
      parentNodeId: 'n0',
      childNodeIds: [] as string[],
      node: {
        nodeType: 'Parallel Seq Scan',
        relationName: 'users',
        sharedHitBlocks: 5000,
        sharedReadBlocks: 120000,
        workers: [
          {
            workerNumber: 0,
            actualTotalTimeMs: 50,
            actualRows: 500000,
            sharedHitBlocks: 2500,
            sharedReadBlocks: 60000,
            tempReadBlocks: null,
            tempWrittenBlocks: null,
          },
          {
            workerNumber: 1,
            actualTotalTimeMs: 55,
            actualRows: 500000,
            sharedHitBlocks: 2500,
            sharedReadBlocks: 60000,
          },
        ],
      },
      metrics: {
        exclusiveActualTimeMsApprox: 50,
        subtreeTimeShare: 0.5,
        bufferShareOfPlan: 0.1,
      },
    },
  ],
  findings: [
    {
      findingId: 'f1',
      ruleId: 'test-rule',
      severity: 2,
      confidence: 1,
      category: 0,
      title: 'Test finding',
      summary: 'summary text',
      explanation: 'expl',
      evidence: {},
      suggestion: 'sug',
      nodeIds: ['n1'],
    },
  ],
  narrative: {
    whatHappened: 'what',
    whereTimeWent: 'where',
    whatLikelyMatters: 'matters',
    whatProbablyDoesNotMatter: 'not',
  },
  summary: {
    totalNodeCount: 2,
    maxDepth: 1,
    hasActualTiming: true,
    hasBuffers: true,
    plannerCosts: 'present' as const,
    rootInclusiveActualTimeMs: 100,
    topExclusiveTimeHotspotNodeIds: ['n1'],
    topInclusiveTimeHotspotNodeIds: [] as string[],
    topSharedReadHotspotNodeIds: ['n1'],
    severeFindingsCount: 0,
    warnings: [] as string[],
    bottlenecks: [
      {
        insightId: 'bn_test',
        rank: 1,
        kind: 'time_exclusive',
        bottleneckClass: 'cpuHotspot',
        causeHint: 'primaryFocus',
        headline: 'Primary work at: test',
        detail: 'Detail line for bottleneck test.',
        nodeIds: ['n1'],
        relatedFindingIds: [],
        symptomNote: null,
      },
    ],
  },
  indexOverview: {
    seqScanCount: 1,
    indexScanCount: 0,
    indexOnlyScanCount: 0,
    bitmapHeapScanCount: 0,
    bitmapIndexScanCount: 0,
    hasAppendOperator: false,
    suggestsChunkedBitmapWorkload: false,
    chunkedWorkloadNote: null,
  },
  indexInsights: [
    {
      nodeId: 'n1',
      accessPathFamily: 'seqScan',
      nodeType: 'Parallel Seq Scan',
      relationName: 'users',
      indexName: null,
      signalKinds: ['missingIndexInvestigation'],
      headline: 'Seq Scan on `users` — filter/index investigation may be warranted',
      facts: {},
    },
  ],
  explainMetadata: {
    options: { format: 'json', analyze: true, verbose: true, buffers: true, costs: true },
    sourceExplainCommand: null,
  },
  planInputNormalization: { kind: 'rawJson' as const, detail: null },
  optimizationSuggestions: [
    {
      suggestionId: 'sg_test_1',
      category: 'index_experiment',
      suggestedActionType: 'create_index_candidate',
      title: 'Mock optimization suggestion title',
      summary: 'Mock summary for UI test — validate with EXPLAIN.',
      details: 'detail',
      rationale: 'rationale',
      confidence: 'medium',
      priority: 'high',
      targetNodeIds: ['n1'],
      relatedFindingIds: [],
      relatedIndexInsightNodeIds: [],
      cautions: ['caution line'],
      validationSteps: ['Run EXPLAIN (ANALYZE, BUFFERS).'],
      suggestionFamily: 'index_experiments',
      recommendedNextAction: 'Prototype a btree aligned with filters on users.',
      whyItMatters: 'Seq scans on large relations deserve a measured index experiment.',
      targetDisplayLabel: 'Parallel Seq Scan on users',
      relatedBottleneckInsightIds: ['bn_test'],
    },
  ],
}

vi.mock('../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client')>()
  return {
    ...actual,
    fetchAppConfig: (...args: unknown[]) => fetchAppConfigMock(...args) as ReturnType<typeof actual.fetchAppConfig>,
    analyzePlanWithQuery: vi.fn(async () => mockAnalysis),
    getAnalysis: (...args: unknown[]) => getAnalysisMock(...args) as Promise<typeof mockAnalysis>,
    exportMarkdown: vi.fn(async () => ({ analysisId: 'a1', markdown: '' })),
    exportHtml: vi.fn(async () => ({ analysisId: 'a1', html: '' })),
    exportJson: vi.fn(async () => mockAnalysis),
  }
})

const clipboardWrite = vi.fn().mockResolvedValue(undefined)

let execCmdSpy: ReturnType<typeof vi.spyOn> | undefined

const defaultAppConfig = {
  authEnabled: false,
  authMode: 'None',
  authIdentityKind: 'none',
  authHelp: '',
  requireIdentityForWrites: false,
  defaultAccessScope: 'link',
  rateLimitingEnabled: false,
  storage: { databasePath: 'data/autopsy.db' },
}

beforeEach(() => {
  try {
    localStorage.removeItem(ANALYZE_WORKSPACE_LOCAL_STORAGE_KEY)
    localStorage.removeItem('pqat_workflow_guide_v1')
  } catch {
    /* jsdom / restricted storage */
  }
  /** Phase 84: real app tries sync execCommand(copy) first; force fallback to clipboard so tests assert writeText like production browsers that reject execCommand in jsdom. */
  execCmdSpy?.mockRestore()
  execCmdSpy = vi.spyOn(document as Document & { execCommand: (commandId: string) => boolean }, 'execCommand').mockReturnValue(
    false,
  )
  clipboardWrite.mockClear()
  fetchAppConfigMock.mockResolvedValue(defaultAppConfig)
  getAnalysisMock.mockImplementation(async (id: string) => ({ ...mockAnalysis, analysisId: id }))
  Object.assign(navigator, {
    clipboard: { writeText: clipboardWrite },
  })
})

afterEach(() => {
  execCmdSpy?.mockRestore()
  cleanup()
  vi.mocked(analyzePlanWithQuery).mockImplementation(async () => mockAnalysis)
})

test('curated analyze examples expose stable try chips', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  for (const ex of ANALYZE_PLAN_EXAMPLES) {
    expect(screen.getByTestId(`analyze-try-example-${ex.id}-capture`)).toBeInTheDocument()
  }
})

test('Phase 162: lower band exposes progressive-depth staging hook', async () => {
  vi.mocked(analyzePlanWithQuery).mockResolvedValue(mockAnalysis)
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' }, { timeout: 15_000 })
  const band = screen.getByLabelText('Findings and node detail')
  expect(band).toHaveClass('pqat-analyzeLowerBand--progressiveDepth')
  expect(band).toHaveAttribute('data-pqat-lower-band-depth', 'progressive')
})

test('Try example loads bundled sample JSON and runs analyze', async () => {
  const spy = vi.mocked(analyzePlanWithQuery)
  spy.mockImplementation(async (body: string) => {
    expect(body).toMatch(/Seq Scan/)
    expect(body).toMatch(/users/)
    return mockAnalysis
  })
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  fireEvent.click(screen.getByTestId('analyze-try-example-simple-seq-scan-capture'))
  await waitFor(() => expect(spy).toHaveBeenCalled())
  await waitFor(() => expect(screen.getByTestId('analyze-summary-takeaway')).toBeInTheDocument())
})

test('Phase 140: default root selection keeps graph investigation idle until user focuses the plan', async () => {
  vi.mocked(analyzePlanWithQuery).mockResolvedValue(mockAnalysis)
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' }, { timeout: 15_000 })

  const root = document.querySelector('.pqat-page[data-pqat-analyze-graph-investigation]')
  expect(root).toBeTruthy()
  expect(root).toHaveAttribute('data-pqat-analyze-graph-investigation', 'idle')
  expect(root).toHaveAttribute('data-pqat-analyze-investigation-via', 'none')
  expect(document.querySelector('[data-pqat-summary-graph-selected="1"]')).toBeNull()

  await waitFor(() => expect(document.querySelector('.react-flow__node[data-id="n1"]')).not.toBeNull(), { timeout: 15_000 })
  fireEvent.click(document.querySelector('.react-flow__node[data-id="n1"]')!)

  await waitFor(() => {
    expect(document.querySelector('.pqat-page[data-pqat-analyze-graph-investigation]')).toHaveAttribute(
      'data-pqat-analyze-graph-investigation',
      'active',
    )
  })
  await waitFor(() => {
    expect(document.querySelector('.pqat-page[data-pqat-analyze-investigation-via]')).toHaveAttribute(
      'data-pqat-analyze-investigation-via',
      'canvas',
    )
  })
}, 25_000)

test('Phase 140: Clear resets graph investigation to idle', async () => {
  vi.mocked(analyzePlanWithQuery).mockResolvedValue(mockAnalysis)
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' }, { timeout: 15_000 })
  await waitFor(() => expect(document.querySelector('.react-flow__node[data-id="n1"]')).not.toBeNull(), { timeout: 15_000 })
  fireEvent.click(document.querySelector('.react-flow__node[data-id="n1"]')!)
  await waitFor(() => {
    expect(document.querySelector('.pqat-page[data-pqat-analyze-graph-investigation]')).toHaveAttribute(
      'data-pqat-analyze-graph-investigation',
      'active',
    )
  })
  fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
  await waitFor(() => {
    expect(document.querySelector('.pqat-page[data-pqat-analyze-graph-investigation]')).toHaveAttribute(
      'data-pqat-analyze-graph-investigation',
      'idle',
    )
  })
  expect(document.querySelector('.pqat-page[data-pqat-analyze-investigation-via]')).toHaveAttribute(
    'data-pqat-analyze-investigation-via',
    'none',
  )
}, 25_000)

test('Phase 143: text tree selection marks investigation via text (not canvas)', async () => {
  vi.mocked(analyzePlanWithQuery).mockResolvedValue(mockAnalysis)
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' }, { timeout: 15_000 })
  fireEvent.click(screen.getByRole('button', { name: 'Text' }))
  await waitFor(() => expect(document.querySelector('.react-flow')).toBeNull())
  fireEvent.click(screen.getByRole('button', { name: /Hash Join/i }))
  await waitFor(() => {
    expect(document.querySelector('.pqat-page[data-pqat-analyze-investigation-via]')).toHaveAttribute(
      'data-pqat-analyze-investigation-via',
      'text',
    )
  })
}, 25_000)

test('Phase 156: text-tree-led investigation shows Ranked live thread return after opening Ranked', async () => {
  vi.mocked(analyzePlanWithQuery).mockResolvedValue(mockAnalysis)
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' }, { timeout: 15_000 })
  fireEvent.click(screen.getByRole('button', { name: 'Text' }))
  await waitFor(() => expect(document.querySelector('.react-flow')).toBeNull())
  const textTree = screen.getByTestId('analyze-plan-text-tree')
  fireEvent.click(within(textTree).getByRole('button', { name: /Parallel Seq Scan/i }))
  await waitFor(() => {
    expect(document.querySelector('.pqat-page[data-pqat-analyze-investigation-via]')).toHaveAttribute(
      'data-pqat-analyze-investigation-via',
      'text',
    )
  })
  fireEvent.click(screen.getByTestId('analyze-graph-issue-open-ranked-top'))
  await waitFor(() => {
    expect(screen.getByTestId('analyze-ranked-return-live-thread')).toBeInTheDocument()
  })
}, 25_000)

test('Phase 143: graph issue band shows secondary cue when multiple findings cite the node', async () => {
  vi.mocked(analyzePlanWithQuery).mockResolvedValueOnce({
    ...mockAnalysis,
    findings: [
      mockAnalysis.findings[0],
      {
        ...mockAnalysis.findings[0],
        findingId: 'f2',
        title: 'Additional ranked signal',
        severity: 1,
        summary: 'Another summary clause here.',
      },
    ],
  })
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' }, { timeout: 15_000 })
  await waitFor(() => expect(document.querySelector('.react-flow__node[data-id="n1"]')).not.toBeNull(), { timeout: 15_000 })
  fireEvent.click(document.querySelector('.react-flow__node[data-id="n1"]')!)
  const issue = await screen.findByTestId('analyze-graph-issue-summary')
  expect(issue.querySelector('[data-testid="analyze-graph-issue-secondary-cue"]')).toBeTruthy()
  expect(screen.getByTestId('analyze-graph-issue-ranked-branch')).toBeInTheDocument()
  expect(screen.getByTestId('analyze-graph-issue-open-ranked-top')).toHaveTextContent('Open')
  fireEvent.click(screen.getByTestId('analyze-graph-issue-open-ranked-top'))
  await waitFor(() => {
    expect(screen.getByText('Strongest · 2 cites · write-up')).toBeInTheDocument()
  })
}, 25_000)

test('analyze workflow guide is visible on empty load and toggles', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  expect(screen.getByTestId('analyze-workflow-guide-panel')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /Analyze a plan/i })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /Hide guide/i }))
  expect(screen.queryByTestId('analyze-workflow-guide-panel')).toBeNull()
  expect(JSON.parse(localStorage.getItem('pqat_workflow_guide_v1')!).analyzeDismissed).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: /How to use Analyze/i }))
  expect(screen.getByTestId('analyze-workflow-guide-panel')).toBeInTheDocument()
})

test('analyze ?guide=1 opens guide even when previously dismissed', async () => {
  localStorage.setItem('pqat_workflow_guide_v1', JSON.stringify({ v: 1, analyzeDismissed: true }))
  render(
    <MemoryRouter initialEntries={['/?guide=1']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  await waitFor(() => {
    expect(screen.getByTestId('analyze-workflow-guide-panel')).toBeInTheDocument()
  })
})

test('analyze dismissed user starts with guide closed without guide param', async () => {
  localStorage.setItem('pqat_workflow_guide_v1', JSON.stringify({ v: 1, analyzeDismissed: true }))
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  expect(screen.queryByTestId('analyze-workflow-guide-panel')).toBeNull()
})

test('analyze workflow guide hotkey opens from body target', async () => {
  localStorage.setItem('pqat_workflow_guide_v1', JSON.stringify({ v: 1, analyzeDismissed: true }))
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  expect(screen.queryByTestId('analyze-workflow-guide-panel')).toBeNull()
  fireEvent.keyDown(document.body, { key: '?', bubbles: true })
  expect(screen.getByTestId('analyze-workflow-guide-panel')).toBeInTheDocument()
})

test('analyze Esc closes workflow guide when focus is not in an input', async () => {
  localStorage.setItem('pqat_workflow_guide_v1', JSON.stringify({ v: 1, analyzeDismissed: true }))
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  fireEvent.keyDown(document.body, { key: '?', bubbles: true })
  await waitFor(() => expect(screen.getByTestId('analyze-workflow-guide-panel')).toBeInTheDocument())
  fireEvent.keyDown(document.body, { key: 'Escape', bubbles: true })
  expect(screen.queryByTestId('analyze-workflow-guide-panel')).toBeNull()
  expect(JSON.parse(localStorage.getItem('pqat_workflow_guide_v1')!).analyzeDismissed).toBe(true)
})

test('analyze Esc does not close workflow guide while plan input is focused', async () => {
  localStorage.setItem('pqat_workflow_guide_v1', JSON.stringify({ v: 1, analyzeDismissed: true }))
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  fireEvent.keyDown(document.body, { key: '?', bubbles: true })
  await waitFor(() => expect(screen.getByTestId('analyze-workflow-guide-panel')).toBeInTheDocument())
  const planBox = screen.getByPlaceholderText(/JSON or psql QUERY PLAN cell/i)
  fireEvent.focus(planBox)
  fireEvent.keyDown(planBox, { key: 'Escape', bubbles: true })
  expect(screen.getByTestId('analyze-workflow-guide-panel')).toBeInTheDocument()
})

test('analyze opening guide via toggle moves focus to guide title', async () => {
  localStorage.setItem('pqat_workflow_guide_v1', JSON.stringify({ v: 1, analyzeDismissed: true }))
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  fireEvent.click(screen.getByRole('button', { name: /How to use Analyze/i }))
  await waitFor(() => {
    expect(document.getElementById('analyze-workflow-guide-title')).toBe(document.activeElement)
  })
})

test('analyze workflow guide announcer reports explicit open and close', async () => {
  localStorage.setItem('pqat_workflow_guide_v1', JSON.stringify({ v: 1, analyzeDismissed: true }))
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  fireEvent.click(screen.getByRole('button', { name: /How to use Analyze/i }))
  await waitFor(() => {
    expect(screen.getByTestId('analyze-workflow-guide-announcer')).toHaveTextContent(/Analyze workflow guide opened/i)
  })
  fireEvent.click(screen.getByRole('button', { name: /Hide guide/i }))
  await waitFor(() => {
    expect(screen.getByTestId('analyze-workflow-guide-announcer')).toHaveTextContent(/Analyze workflow guide closed/i)
  })
})

test('analyze workflow guide announcer reports open from ?guide=1 after dismiss', async () => {
  localStorage.setItem('pqat_workflow_guide_v1', JSON.stringify({ v: 1, analyzeDismissed: true }))
  render(
    <MemoryRouter initialEntries={['/?guide=1']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  await waitFor(() => {
    expect(screen.getByTestId('analyze-workflow-guide-announcer')).toHaveTextContent(/Guided help opened from link/i)
  })
})

test(
  'default selected node without workers omits worker UI',
  async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )
    await waitForAnalyzeAppReady()

    fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
    fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
    expect(await screen.findByRole('button', { name: 'Finding: Test finding' }, { timeout: 25_000 })).toBeInTheDocument()

    expect(screen.queryByLabelText('Parallel workers')).toBeNull()
    expect(screen.queryByLabelText('Worker summary')).toBeNull()
  },
  35_000,
)

test('Analyze findings and hotspots do not nest buttons (valid HTML)', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])

  expect(await screen.findByRole('button', { name: 'Finding: Test finding' })).toBeInTheDocument()
  expect(screen.getAllByRole('heading', { name: 'Findings' }).length).toBeGreaterThan(0)

  const nested = document.querySelectorAll('button button')
  expect(nested.length).toBe(0)
})

test('selected node shows related optimization suggestion when targeted', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByLabelText('Optimization suggestions')

  fireEvent.click(screen.getByRole('button', { name: 'Finding: Test finding' }))
  expect(await screen.findByLabelText('Related optimization suggestion')).toBeInTheDocument()
})

test('selected node shows Access path index insight when indexInsights match node', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' })

  fireEvent.click(screen.getByRole('button', { name: 'Finding: Test finding' }))
  expect(await screen.findByLabelText('Access path index insight')).toBeInTheDocument()
  expect(screen.getByText(/Access path:.*Seq Scan.*users/i)).toBeInTheDocument()
})

test('selected node with workers shows worker summary cue and Workers grid', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' })

  fireEvent.click(screen.getByRole('button', { name: 'Finding: Test finding' }))

  expect(await screen.findByLabelText('Worker summary')).toHaveTextContent(/Workers: 2/)
  fireEvent.click(screen.getByText('Parallel workers'))
  const grid = screen.getByLabelText('Parallel workers')
  expect(within(grid).getByText('Total time')).toBeInTheDocument()
  expect(within(grid).getByText('50ms')).toBeInTheDocument()
  expect(within(grid).getByText('55ms')).toBeInTheDocument()
})

test('optimization suggestions section shows title category and node jump', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  const optSection = await screen.findByLabelText('Optimization suggestions')
  expect(within(optSection).getByText(/Mock optimization suggestion title/)).toBeInTheDocument()

  expect(screen.getByLabelText('Optimization suggestions')).toBeInTheDocument()
  expect(within(optSection).getByText(/Index experiments/i)).toBeInTheDocument()
  expect(within(optSection).getByText(/Medium confidence/i)).toBeInTheDocument()
  expect(within(optSection).queryByText(/Confidence: medium/i)).toBeNull()
  expect(within(optSection).getByText(/^Next$/)).toBeInTheDocument()
  expect(within(optSection).getByRole('button', { name: /Focus Parallel Seq Scan on users/i })).toBeInTheDocument()
})

test('selected node shows Buffer I/O when plan node includes buffer counters', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' })

  fireEvent.click(screen.getByRole('button', { name: 'Finding: Test finding' }))
  expect(await screen.findByText('Buffer I/O')).toBeInTheDocument()
  expect(screen.getByText(/Shared read blocks:/)).toBeInTheDocument()
  expect(screen.getByText(/Shared hit blocks:/)).toBeInTheDocument()
})

test('finding Copy uses clipboard without triggering row navigation side effects', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' })

  const copyBtns = screen.getAllByRole('button', { name: /Copy finding reference/i })
  fireEvent.click(copyBtns[0])
  expect(clipboardWrite).toHaveBeenCalled()

  const row = screen.getByRole('button', { name: 'Finding: Test finding' })
  expect(within(row).getByText(/Test finding/)).toBeInTheDocument()
})

test('deep link ?node= selects that node after analyze (before URL sync overwrite)', async () => {
  render(
    <MemoryRouter initialEntries={['/?node=n1']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  expect(await screen.findByRole('button', { name: 'Finding: Test finding' })).toBeInTheDocument()

  await waitFor(() => {
    expect(screen.getAllByRole('button', { name: /Copy share link/i }).length).toBeGreaterThan(0)
  })
  fireEvent.click(screen.getAllByRole('button', { name: /Copy share link/i })[0])
  expect(clipboardWrite).toHaveBeenCalled()
  const arg = clipboardWrite.mock.calls.at(-1)?.[0] as string
  expect(arg).toContain('node=n1')
  expect(arg).toMatch(/analysis=a1\b/)
  expect(arg).toContain('PQAT analysis:')
})

test('?analysis= loads persisted analysis via getAnalysis', async () => {
  render(
    <MemoryRouter initialEntries={['/?analysis=persisted99']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  await screen.findByRole('button', { name: 'Finding: Test finding' })
  expect(getAnalysisMock).toHaveBeenCalledWith('persisted99')
})

test('invalid ?analysis= shows a clear error', async () => {
  getAnalysisMock.mockRejectedValueOnce(new AnalysisNotFoundError('badid'))
  render(
    <MemoryRouter initialEntries={['/?analysis=badid']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  expect(await screen.findByText(/No stored analysis/i)).toBeInTheDocument()
})

test('normalization status shows after analyze when API returns planInputNormalization', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  expect(await screen.findByLabelText('Plan input normalization')).toHaveTextContent(/Parsed raw JSON directly/)
})

test('PlanParseError surfaces message and hint without stack trace', async () => {
  vi.mocked(analyzePlanWithQuery).mockRejectedValueOnce(new PlanParseError('Could not rebuild JSON.', 'Try copying the cell directly.'))
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: 'x' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  const banner = await screen.findByTestId('analyze-page-error')
  expect(banner).toHaveTextContent('Could not rebuild JSON.')
  expect(banner).toHaveTextContent('Try copying the cell directly.')
  expect(within(banner).getByText('Error')).toBeInTheDocument()
})

test('Plan source / EXPLAIN metadata section shows planner cost line', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  fireEvent.click(await screen.findByText(/^Plan source & EXPLAIN metadata$/i))
  await screen.findByLabelText('Plan source and EXPLAIN metadata')
  expect(screen.getByText(/Planner costs:/i)).toBeInTheDocument()
})

test('suggested EXPLAIN copy uses clipboard', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  const sourceSql = screen
    .getAllByRole('textbox')
    .find((el) => (el as HTMLTextAreaElement).placeholder.includes('SELECT ...'))
  expect(sourceSql).toBeTruthy()
  fireEvent.change(sourceSql!, { target: { value: 'SELECT 1' } })
  fireEvent.click(screen.getByText('Suggested EXPLAIN command (copy-paste)'))
  const btn = await screen.findByRole('button', { name: /Copy suggested EXPLAIN/i })
  fireEvent.click(btn)
  expect(clipboardWrite).toHaveBeenCalled()
  expect(String(clipboardWrite.mock.calls.at(-1)?.[0])).toContain('EXPLAIN (')
})

test('auth mode shows Copy artifact link (private) when artifactAccess is private', async () => {
  fetchAppConfigMock.mockResolvedValueOnce({
    authEnabled: true,
    authMode: 'BearerSubject',
    authIdentityKind: 'legacy_bearer',
    authHelp: 'Legacy bearer mode.',
    requireIdentityForWrites: true,
    defaultAccessScope: 'private',
    rateLimitingEnabled: false,
    storage: { databasePath: 'data/autopsy.db' },
  })
  vi.mocked(analyzePlanWithQuery).mockResolvedValueOnce({
    ...mockAnalysis,
    artifactAccess: {
      ownerUserId: 'u1',
      accessScope: 'private',
      sharedGroupIds: [],
      allowLinkAccess: false,
    },
  })
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' })
  expect(screen.getAllByRole('button', { name: /Copy artifact link \(private\)/i }).length).toBeGreaterThan(0)
})

test('graph node click shows in-graph issue summary and demoted shelf without auto-jumping the ranked list', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' }, { timeout: 15_000 })

  await waitFor(() => expect(document.querySelector('.react-flow__node[data-id="n1"]')).not.toBeNull(), { timeout: 15_000 })
  const node = document.querySelector('.react-flow__node[data-id="n1"]')
  expect(node).toBeTruthy()
  fireEvent.click(node!)

  const issue = await screen.findByTestId('analyze-graph-issue-summary')
  expect(issue).toHaveTextContent(/Live thread/i)
  expect(issue).toHaveTextContent('Test finding')
  expect(screen.getByTestId('analyze-graph-issue-why-inline')).toBeInTheDocument()
  expect(issue.querySelector('.pqat-graphIssueSummary__inspectLabel')).toHaveTextContent(/^Next$/)
  expect(issue).toHaveTextContent(/timings|graph|Ranked|Read/i)

  const timingsBtn = await screen.findByTestId('analyze-graph-issue-open-selected-detail')
  expect(timingsBtn).toHaveTextContent(/Metrics/i)
  expect(screen.getByTestId('analyze-graph-issue-open-ranked-top')).toBeInTheDocument()
  fireEvent.click(timingsBtn)
  await waitFor(() => expect(document.getElementById(ANALYZE_SELECTED_NODE_ANCHOR_ID)).not.toBeNull())

  const shelf = await screen.findByTestId('analyze-graph-local-findings-shelf')
  expect(shelf).toBeInTheDocument()
  expect(screen.getByTestId('analyze-graph-local-shelf-fold-summary')).toBeInTheDocument()
  expect(shelf).toHaveTextContent(/Other citations|More in Ranked/)
  expect(shelf).toHaveTextContent('Test finding')
  expect(shelf.querySelector('.pqat-localFindingPreview__summary')).toBeNull()
  expect(within(shelf).queryByTestId('analyze-graph-local-findings-shelf-see-f1')).toBeNull()
  expect(screen.getByTestId('analyze-local-evidence-bridge')).toBeInTheDocument()
  expect(screen.queryByTestId('analyze-detail-local-findings-shelf')).toBeNull()
  expect(screen.queryByText('From plan')).not.toBeInTheDocument()

  fireEvent.click(screen.getByTestId('analyze-graph-issue-open-ranked-top'))
  await waitFor(() => {
    expect(screen.getByText('Thread · write-up')).toBeInTheDocument()
  })
}, 25_000)

test('local evidence bridge opens ranked list with continuation hint (explicit)', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' }, { timeout: 15_000 })

  await waitFor(() => expect(document.querySelector('.react-flow__node[data-id="n1"]')).not.toBeNull(), { timeout: 15_000 })
  fireEvent.click(document.querySelector('.react-flow__node[data-id="n1"]')!)

  await screen.findByTestId('analyze-graph-local-findings-shelf')
  expect(screen.queryByText('From plan')).not.toBeInTheDocument()

  fireEvent.click(screen.getByTestId('analyze-local-evidence-open-top-in-list'))
  await waitFor(() => {
    expect(screen.getByText('From plan')).toBeInTheDocument()
  })
}, 25_000)

test(
  'plan workspace: text mode hides React Flow; graph mode shows canvas',
  async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    )
    await waitForAnalyzeAppReady()

    fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
    fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
    await screen.findByLabelText('Analyze workspace', {}, { timeout: 15_000 })

    fireEvent.click(screen.getByRole('button', { name: 'Text' }))
    expect(document.querySelector('.react-flow')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Graph' }))
    await waitFor(
      () => {
        expect(document.querySelector('.react-flow')).not.toBeNull()
      },
      { timeout: 15_000 },
    )
  },
  25_000,
)

test('plan guide shows main bottlenecks when summary includes them', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' }, { timeout: 15_000 })

  expect(screen.getByRole('heading', { name: 'Main bottlenecks' })).toBeInTheDocument()
  expect(screen.getAllByText(/Primary work at: test/i).length).toBeGreaterThan(0)
})

test('customize workspace Down on guide order persists layout to localStorage', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()

  fireEvent.change(screen.getAllByPlaceholderText(/QUERY PLAN cell/i)[0], { target: { value: '[]' } })
  fireEvent.click(screen.getAllByRole('button', { name: /Analyze/i })[0])
  await screen.findByRole('button', { name: 'Finding: Test finding' }, { timeout: 15_000 })

  const customizeSummaries = screen.getAllByText(/Customize workspace layout/i).filter((n) => n.tagName === 'SUMMARY')
  expect(customizeSummaries.length).toBeGreaterThan(0)
  fireEvent.click(customizeSummaries[0])
  const guideList = await screen.findByRole('list', { name: 'Plan guide section order' }, { timeout: 15_000 })
  const downButtons = within(guideList).getAllByRole('button', { name: 'Down' })
  fireEvent.click(downButtons[0])

  const raw = localStorage.getItem(ANALYZE_WORKSPACE_LOCAL_STORAGE_KEY)
  expect(raw).toBeTruthy()
  const stored = JSON.parse(raw!) as { guideSectionOrder: string[] }
  expect(stored.guideSectionOrder[0]).toBe('whatHappened')
})

test('capture panel shows guided empty state before first analysis', async () => {
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  await waitForAnalyzeAppReady()
  expect(screen.getByText(/^Ready$/)).toBeInTheDocument()
  expect(screen.getByText(/Paste a plan or use a sample above/i)).toBeInTheDocument()
})
