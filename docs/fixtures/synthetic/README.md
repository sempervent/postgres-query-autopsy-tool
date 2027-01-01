# Synthetic EXPLAIN fixtures (documentation only)

These JSON files are **synthetic** plans: they mirror shapes used in Playwright/E2E
(`src/frontend/web/e2e/fixtures/`, `src/backend/.../e2e-fixtures/`) but contain **no
customer data** and are safe to paste into docs and tutorials.

## Verification

From the repository root (after `pip install -r requirements-docs.txt`):

```bash
./scripts/verify-docs-synthetic-fixtures.sh
```

The script byte-compares each file here to the canonical E2E fixture of the same name.

## Use in docs

- **Analyze tutorial paste:** `simple_seq_scan.json`
- **Compare before/after pair:** `compare_before_seq_scan.json` + `compare_after_index_scan.json`

Do **not** treat these as live production captures — they exist so readers can reproduce
UI screenshots and API flows without running `EXPLAIN ANALYZE` on real workloads.