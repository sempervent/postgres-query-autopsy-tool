#!/usr/bin/env bash
# Verify docs synthetic EXPLAIN JSON stays byte-identical to E2E canonical fixtures.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DOC_SYN="$ROOT/docs/fixtures/synthetic"
E2E="$ROOT/src/frontend/web/e2e/fixtures"

for name in simple_seq_scan.json compare_before_seq_scan.json compare_after_index_scan.json; do
  doc="$DOC_SYN/$name"
  src="$E2E/$name"
  if [[ ! -f "$doc" ]]; then
    echo "missing $doc" >&2
    exit 1
  fi
  if [[ ! -f "$src" ]]; then
    echo "missing canonical $src" >&2
    exit 1
  fi
  if ! cmp -s "$doc" "$src"; then
    echo "drift: $name differs from $src" >&2
    exit 1
  fi
  echo "OK $name"
done