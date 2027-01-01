"""MkDocs hooks: tune lunr search index for portfolio docs (Wave 2)."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

log = logging.getLogger("mkdocs.hooks.portfolio_search")

_URL_PREFIX_BOOST: dict[str, str] = {
    "compare-workflow/": (
        "compare execution plans compare two plans before after rewrite diff "
    ),
    "analyze-workflow/": (
        "analyze execution plan slow query autopsy findings hotspots "
    ),
    "index.html": (
        "postgresql slow query execution plan autopsy analyze compare "
    ),
    "capturing-explain-json/": (
        "EXPLAIN ANALYZE BUFFERS risks capture execution plan JSON "
    ),
}

_EXCLUDE_URL_PREFIX = "implementation-log/"


def on_post_build(config: dict[str, Any], **kwargs: Any) -> None:
    site_dir = Path(config["site_dir"])
    index_path = site_dir / "search" / "search_index.json"
    if not index_path.is_file():
        log.warning("portfolio_search: missing %s", index_path)
        return

    payload = json.loads(index_path.read_text(encoding="utf-8"))
    kept: list[dict[str, str]] = []
    dropped = 0
    boosted = 0

    for entry in payload.get("docs", []):
        loc = entry.get("location", "")
        if loc.startswith(_EXCLUDE_URL_PREFIX):
            dropped += 1
            continue

        entry_out = entry
        for prefix, phrase in _URL_PREFIX_BOOST.items():
            if loc == prefix or loc.startswith(prefix):
                entry_out = dict(entry)
                entry_out["text"] = phrase + entry.get("text", "")
                boosted += 1
                break
        kept.append(entry_out)

    payload["docs"] = kept
    index_path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    log.info(
        "portfolio_search: %d entries (%d impl-log dropped, %d boosted)",
        len(kept),
        dropped,
        boosted,
    )