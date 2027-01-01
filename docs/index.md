# Postgres Query Autopsy Tool

[![CI](https://github.com/sempervent/postgres-query-autopsy-tool/actions/workflows/ci.yml/badge.svg)](https://github.com/sempervent/postgres-query-autopsy-tool/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/docs-GitHub%20Pages-222?logo=githubpages&logoColor=white)](https://sempervent.github.io/postgres-query-autopsy-tool/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/sempervent/postgres-query-autopsy-tool/blob/main/LICENSE)

**Purpose:** investigate **slow, buffer-heavy, or structurally surprising** PostgreSQL queries by
reading the **execution plan** like a forensic workstation—not a pretty `EXPLAIN` printout.

Paste `EXPLAIN (ANALYZE, BUFFERS, VERBOSE, FORMAT JSON)` output (or the same plan copied from
`psql`). The tool parses the tree, derives metrics, ranks **findings** with evidence, and—when you
have a before/after—**compares execution plans** heuristically so you can see what moved and why it
matters.

!!! note "Documentation plans only"
    Tutorials and screenshots on this site use **verified synthetic JSON** under
    [Synthetic fixtures](fixtures/synthetic/README.md). They are not production captures.

## When to use it

| Situation | Start here |
|-----------|------------|
| One plan feels hot, I/O-heavy, or mis-estimated | [Analyze workflow](analyze-workflow.md) |
| I changed an index or rewrite and need before/after | [Compare execution plans](compare-workflow.md) |
| I need the right `EXPLAIN` incantation safely | [Capturing EXPLAIN JSON](capturing-explain-json.md) |
| I want operator-level finding definitions | [Findings catalog](findings-catalog.md) |

## How analysis fits together

```mermaid
flowchart LR
  subgraph capture [Capture]
    A[Plan JSON or psql paste]
  end
  subgraph analyze [Analyze]
    B[Normalized plan tree]
    C[Metrics + findings]
    D[Graph / text workspace]
  end
  subgraph compare [Compare]
    E[Plan A + Plan B]
    F[Mapping + deltas]
    G[Change briefing]
  end
  A --> B --> C --> D
  E --> B
  B --> F --> G
```

## See the UI (from CI visual contracts)

Screenshots are region crops from the Playwright **`e2e-visual`** suite on the **simple seq scan**
Analyze fixture and the **seq scan → index scan** Compare pair (synthetic JSON only).

| Analyze — summary triage | Analyze — plan workspace |
|------------------------|-------------------------|
| ![Analyze summary](images/portfolio/analyze-summary.png) | ![Analyze workspace](images/portfolio/analyze-workspace.png) |

| Compare — change summary | Compare — selected pair |
|--------------------------|---------------------------|
| ![Compare summary](images/portfolio/compare-summary.png) | ![Compare pair](images/portfolio/compare-pair.png) |

## Quick start

```bash
make up   # web + API on http://localhost:3000
```

Open **Analyze**, paste synthetic
[`simple_seq_scan.json`](fixtures/synthetic/simple_seq_scan.json), or use **Try example** in the UI.
For Compare, paste
[`compare_before_seq_scan.json`](fixtures/synthetic/compare_before_seq_scan.json) and
[`compare_after_index_scan.json`](fixtures/synthetic/compare_after_index_scan.json).

More setup detail: [Getting Started](getting-started.md).

## Documentation map

**Product workflows**

- [Analyze workflow](analyze-workflow.md) — single-plan investigation
- [Compare execution plans](compare-workflow.md) — before/after diffs
- [Comparison model](comparison-model.md) — how mapping confidence works

**Reference**

- [Architecture](architecture.md)
- [API & reports](api-and-reports.md)
- [Fixtures & sample SQL](fixtures.md)
- [Deployment & auth](deployment-auth.md)

**Contributors**

- [Contributing](contributing.md)
- [Implementation log](implementation-log.md) — phase-by-phase build history (omitted from site search; still in nav)

Published site: [GitHub Pages](https://sempervent.github.io/postgres-query-autopsy-tool/).