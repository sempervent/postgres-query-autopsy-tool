import type { AnalysisFinding } from '../api/types'

export type GraphIssueInspectNext = {
  /** One concrete “do this next” line (no vague “go deeper”). */
  actionLine: string
  /** Optional second line — usually where full evidence lives. */
  supportLine: string
}

type InspectOpts = {
  /** Phase 141: shorter, imperative lines once the user is intentionally investigating the graph. */
  investigationActive?: boolean
}

function linesForRuleId(id: string, investigation: boolean): GraphIssueInspectNext | null {
  const I = investigation
  if (id.includes('buffer-read') || id.includes('buffer')) {
    return I
      ? {
          actionLine: 'Compare shared reads to heap hits—open buffers and counters for this node.',
          supportLine: 'Ranked holds the long-form buffer story when you need proof.',
        }
      : {
          actionLine: 'Compare shared read blocks to heap hits on this operator (buffers in Selected node).',
          supportLine: 'Ranked has the full buffer narrative when you need receipts.',
        }
  }
  if (id.includes('seq-scan') || id.includes('sequential')) {
    return I
      ? {
          actionLine: 'Verify filters and planned vs actual rows; decide if an index changes the path.',
          supportLine: 'Node panel: relation + estimates. Ranked: full write-up.',
        }
      : {
          actionLine: 'Check filters, row estimates, and whether an index would change the access path.',
          supportLine: 'Use Selected node for relation + estimate columns; Ranked for the write-up.',
        }
  }
  if (id.includes('nested-loop') || id.includes('nl-inner')) {
    return I
      ? {
          actionLine: 'Check inner vs outer row counts and mis-estimates on each join side.',
          supportLine: 'Per-side timings in node details; join narrative in Ranked.',
        }
      : {
          actionLine: 'Inspect inner vs outer row counts and mis-estimates on the join sides.',
          supportLine: 'Selected node shows per-side timings; Ranked explains the join risk.',
        }
  }
  if (id.includes('exclusive-cpu') || id.includes('cpu-hotspot')) {
    return I
      ? {
          actionLine: 'Confirm where exclusive time sits in this subtree.',
          supportLine: 'Hotspot numbers in node details; ranked context in Ranked.',
        }
      : {
          actionLine: 'Confirm exclusive time share and where CPU is concentrated in the subtree.',
          supportLine: 'Timings live in Selected node; Ranked ties it to the ranked story.',
        }
  }
  if (id.includes('subtree-runtime')) {
    return I
      ? {
          actionLine: 'Walk children in the graph—find which child owns most inclusive time.',
          supportLine: 'Collapse/expand here; precise timings in node details.',
        }
      : {
          actionLine: 'Trace inclusive time through children—see which child dominates the subtree.',
          supportLine: 'Collapse/expand in the graph; numbers in Selected node.',
        }
  }
  if (id.includes('row-misestimation') || id.includes('misestimat')) {
    return I
      ? {
          actionLine: 'Match planned rows to actuals on this operator and its inputs.',
          supportLine: 'Counts in node details; skew explanation in Ranked.',
        }
      : {
          actionLine: 'Compare planned rows vs actual rows on this operator and its inputs.',
          supportLine: 'Selected node carries the counts; Ranked explains planner skew.',
        }
  }
  if (id.includes('sort-cost') || id.includes('sort')) {
    return I
      ? {
          actionLine: 'Check sort method and work_mem vs spill; shrink sort input if you can.',
          supportLine: 'Sort metrics appear in node details when the plan exposes them.',
        }
      : {
          actionLine: 'Check sort method, memory vs disk, and whether a smaller sort input is possible.',
          supportLine: 'Sort fields show under Selected node when present.',
        }
  }
  if (id.includes('bitmap-recheck')) {
    return I
      ? {
          actionLine: 'Check bitmap recheck rate vs heap fetches—is the bitmap too loose?',
          supportLine: 'Heap/bitmap breakdown lives in Ranked for this rule.',
        }
      : {
          actionLine: 'Review bitmap heap recheck rate and whether the bitmap is too loose.',
          supportLine: 'Ranked lays out bitmap vs heap evidence.',
        }
  }
  if (id.includes('potential-indexing') || id.includes('index-access')) {
    return I
      ? {
          actionLine: 'Sanity-check index ideas against filters and correlation before DDL.',
          supportLine: 'Index hints ride with node details when we have them.',
        }
      : {
          actionLine: 'Validate index candidates against filters and correlation—don’t index blindly.',
          supportLine: 'Index insight rows (when present) sit with Selected node.',
        }
  }
  if (id.includes('hash-join')) {
    return I
      ? {
          actionLine: 'Compare build vs probe rows and watch for hash memory pressure.',
          supportLine: 'Join-side metrics in node details when available.',
        }
      : {
          actionLine: 'Check build vs probe row counts and memory pressure on the hash join.',
          supportLine: 'Selected node shows join-side metrics when available.',
        }
  }
  if (id.includes('statistics') || id.includes('stats')) {
    return I
      ? {
          actionLine: 'Treat as stats/plan-shape: reconcile estimates with reality before schema changes.',
          supportLine: 'Rule detail stays in Ranked.',
        }
      : {
          actionLine: 'Treat this as a stats/plan-shape signal—compare estimates to reality before changing DDL.',
          supportLine: 'Ranked explains what the rule saw on this node.',
        }
  }
  if (id.includes('plan-complexity') || id.includes('repeated-expensive')) {
    return I
      ? {
          actionLine: 'Map the expensive subtree—spot repeated work you should not pay twice.',
          supportLine: 'Use graph path + node timings to localize the hotspot.',
        }
      : {
          actionLine: 'Map the expensive subtree and whether the same work repeats unnecessarily.',
          supportLine: 'Use the graph path + Selected node timings to localize it.',
        }
  }
  if (id.includes('materialize')) {
    return I
      ? {
          actionLine: 'Check materialize loops: spill vs re-scan dominating cost?',
          supportLine: 'Worker/materialize lines in node details when present.',
        }
      : {
          actionLine: 'Check materialize loops and whether spilling or re-scan dominates.',
          supportLine: 'Worker/materialize lines appear in Selected node when present.',
        }
  }
  if (id.includes('append-chunk')) {
    return I
      ? {
          actionLine: 'For append/chunk paths, identify which child is hot and why.',
          supportLine: 'Chunk/bitmap summaries cluster in Ranked for this plan.',
        }
      : {
          actionLine: 'For append/bitmap chunk paths, verify which child runs hot and why.',
          supportLine: 'Ranked summarizes chunk/bitmap findings for this plan.',
        }
  }
  if (id.includes('fan-out') || id.includes('join')) {
    return I
      ? {
          actionLine: 'Check join cardinality—does one side explode row counts?',
          supportLine: 'Join context in node details; finding body in Ranked.',
        }
      : {
          actionLine: 'Inspect join cardinality and whether one side explodes row counts.',
          supportLine: 'Selected node shows join context; Ranked has the finding body.',
        }
  }
  return null
}

/**
 * Phase 138: issue-shaped next step from the strongest local finding.
 * Phase 141: optional **`investigationActive`** tightens copy for intentional graph focus.
 * Uses stable `ruleId` substrings from backend rules (`F.seq-scan-concern`, etc.).
 */
export function inspectNextFromFinding(f: AnalysisFinding, options?: InspectOpts): GraphIssueInspectNext {
  const id = (f.ruleId ?? '').toLowerCase()
  const inv = Boolean(options?.investigationActive)
  const mapped = linesForRuleId(id, inv)
  if (mapped) return mapped

  return inv
    ? {
        actionLine: 'Read timings and I/O for this operator, then spot-check hot children in the graph.',
        supportLine: 'Ranked keeps evidence blocks and the ranked narrative.',
      }
    : {
        actionLine: 'Read timings and I/O on this operator, then sanity-check against children in the graph.',
        supportLine: 'Ranked keeps the full write-up and evidence blocks.',
      }
}
