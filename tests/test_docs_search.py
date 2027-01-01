"""Docs search relevance — strict MkDocs build + lunr ranking (portfolio Wave 2)."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest
from lunr import lunr

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"


def _strict_build() -> None:
    subprocess.run(
        [sys.executable, "-m", "mkdocs", "build", "--clean", "--strict"],
        cwd=ROOT,
        check=True,
        capture_output=True,
        text=True,
    )
    subprocess.run(
        [str(ROOT / "scripts" / "verify-docs-synthetic-fixtures.sh")],
        cwd=ROOT,
        check=True,
    )


def _index() -> tuple[object, list[dict[str, str]]]:
    data = json.loads((SITE / "search" / "search_index.json").read_text(encoding="utf-8"))
    docs = data["docs"]
    ref_docs = [
        {
            "id": str(i),
            "title": d["title"],
            "text": d["text"],
            "location": d["location"],
        }
        for i, d in enumerate(docs)
    ]
    idx = lunr("id", ["title", "text"], ref_docs)
    return idx, ref_docs


def _distinct_page_urls(
    hits: list[dict], ref_docs: list[dict[str, str]], limit: int
) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for hit in hits:
        doc = ref_docs[int(hit["ref"])]
        base = doc["location"].split("#", 1)[0]
        if base in seen:
            continue
        seen.add(base)
        out.append(base)
        if len(out) >= limit:
            break
    return out


@pytest.fixture(scope="module")
def built_site() -> None:
    _strict_build()


def test_search_compare_execution_plans_top_three(built_site: None) -> None:
    idx, ref_docs = _index()
    hits = idx.search("compare execution plans")
    assert hits, "expected search hits"
    pages = _distinct_page_urls(hits, ref_docs, 3)
    assert pages[0].startswith("compare-workflow/"), pages
    assert "compare-workflow/" in pages[:3]
    assert not any(p.startswith("implementation-log/") for p in pages[:5])


def test_search_implementation_log_not_in_index(built_site: None) -> None:
    text = (SITE / "search" / "search_index.json").read_text(encoding="utf-8")
    assert "implementation-log/" not in text


def test_search_analyze_execution_plan_prefers_workflow(built_site: None) -> None:
    idx, ref_docs = _index()
    hits = idx.search("analyze execution plan slow query")
    pages = [p for p in _distinct_page_urls(hits, ref_docs, 5) if p]
    assert "analyze-workflow/" in pages[:3], pages