import type { CSSProperties } from 'react'
import type { AnalyzedPlanNode, PlanAnalysisResult } from '../../api/types'
import { joinSideContextLineForNode } from '../../presentation/joinPainHints'
import { bufferCounterRowsForApiNode, planNodeApiHasAnyBufferCounter } from '../../presentation/bufferFieldsPresentation'
import { getWorkersFromPlanNode, workerTableRows } from '../../presentation/workerPresentation'

export function AnalyzeSelectedNodeHeavySections(props: {
  analysis: PlanAnalysisResult
  selectedNode: AnalyzedPlanNode
}) {
  const { analysis, selectedNode } = props

  return (
    <>
      <details className="pqat-details pqat-details--muted pqat-selectedNodeHeavyFold">
        <summary className="pqat-selectedNodeHeavyFold__summary">Operator context signals</summary>
        {(() => {
          const ctx = (selectedNode as { contextEvidence?: Record<string, unknown> }).contextEvidence as
            | Record<string, any>
            | undefined
          const lines: string[] = []
          const side = joinSideContextLineForNode(selectedNode)
          if (side) lines.push(side)
          const hash = ctx?.hashJoin?.childHash
          if (hash?.hashBatches || hash?.diskUsageKb) {
            lines.push(`hash build: batches=${String(hash?.hashBatches ?? '—')} disk=${String(hash?.diskUsageKb ?? '—')}kB`)
          }
          const sort = ctx?.sort
          if (sort?.diskUsageKb || (sort?.sortMethod ?? '').toLowerCase().includes('external')) {
            lines.push(`sort: method=${String(sort?.sortMethod ?? '—')} disk=${String(sort?.diskUsageKb ?? '—')}kB`)
          }
          const waste = ctx?.scanWaste
          if (waste?.rowsRemovedByFilter || waste?.rowsRemovedByIndexRecheck || waste?.heapFetches) {
            lines.push(
              `scan waste: removedByFilter=${String(waste?.rowsRemovedByFilter ?? '—')} recheck=${String(waste?.rowsRemovedByIndexRecheck ?? '—')} heapFetches=${String(waste?.heapFetches ?? '—')}`,
            )
          }
          const memo = ctx?.memoize
          if (memo?.hitRate != null) {
            lines.push(
              `memoize: hitRate=${String(memo.hitRate)} hits=${String(memo.cacheHits ?? '—')} misses=${String(memo.cacheMisses ?? '—')}`,
            )
          }
          if (lines.length === 0)
            return <div className="pqat-selectedNodeHeavyFold__empty">No contextual evidence for this node.</div>
          return (
            <ul className="pqat-selectedNodeHeavyMonoList">
              {lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          )
        })()}
      </details>
      <details className="pqat-details pqat-details--muted pqat-selectedNodeHeavyFold pqat-selectedNodeHeavyFold--tightTop">
        <summary className="pqat-selectedNodeHeavyFold__summary">Debug node id</summary>
        <div className="pqat-selectedNodeHeavyMonoLine">{selectedNode.nodeId}</div>
      </details>
      {planNodeApiHasAnyBufferCounter(selectedNode.node) ? (
        <div className="pqat-selectedNodeHeavyBuffer">
          <div className="pqat-selectedNodeHeavyBuffer__lbl">Buffer I/O</div>
          <div className="pqat-selectedNodeHeavyBuffer__rows">
            {bufferCounterRowsForApiNode(selectedNode.node).map((r) => (
              <div key={r.label}>
                {r.label}: {r.value}
              </div>
            ))}
          </div>
        </div>
      ) : analysis.summary.hasBuffers ? (
        <div className="pqat-selectedNodeHeavyHint">
          This operator has no buffer counters in the payload (often normal for parents); check hotter children or a worker-merged parent.
        </div>
      ) : null}
      {(() => {
        const ws = getWorkersFromPlanNode(selectedNode.node)
        if (!ws.length) return null
        const rows = workerTableRows(ws)
        const cell: CSSProperties = { fontSize: 11, fontFamily: 'var(--mono)' }
        return (
          <details className="pqat-details pqat-details--muted pqat-selectedNodeHeavyFold" open={false}>
            <summary className="pqat-selectedNodeHeavyFold__summary pqat-selectedNodeHeavyFold__summary--strong">Parallel workers</summary>
            <div className="pqat-selectedNodeHeavyWorkersCue">
              Per-worker stats from EXPLAIN JSON (parent row above is the leader aggregate when present).
            </div>
            <div className="pqat-selectedNodeHeavyWorkers" aria-label="Parallel workers">
              <div className="pqat-selectedNodeHeavyWorkers__head" style={{ ...cell, fontWeight: 800, opacity: 0.85 }}>
                <div>#</div>
                <div>Total time</div>
                <div>Rows</div>
                <div>Shared hit</div>
                <div>Shared read</div>
                <div>Temp read / write</div>
              </div>
              {rows.map((r) => (
                <div key={r.workerNumber} className="pqat-selectedNodeHeavyWorkers__row" style={cell}>
                  <div>{r.workerNumber}</div>
                  <div>{r.totalTime}</div>
                  <div>{r.rows}</div>
                  <div>{r.sharedHit}</div>
                  <div>{r.sharedRead}</div>
                  <div>{r.temp}</div>
                </div>
              ))}
            </div>
          </details>
        )
      })()}
      <details className="pqat-details pqat-details--muted pqat-selectedNodeHeavyFold">
        <summary className="pqat-selectedNodeHeavyFold__summary pqat-selectedNodeHeavyFold__summary--strong">Raw plan node JSON</summary>
        <pre className="pqat-selectedNodeHeavyPre">{JSON.stringify(selectedNode.node, null, 2)}</pre>
      </details>
      <details className="pqat-details pqat-details--muted pqat-selectedNodeHeavyFold">
        <summary className="pqat-selectedNodeHeavyFold__summary pqat-selectedNodeHeavyFold__summary--strong">Derived metrics (JSON)</summary>
        <pre className="pqat-selectedNodeHeavyPre">{JSON.stringify(selectedNode.metrics, null, 2)}</pre>
      </details>

    </>
  )
}
