#!/usr/bin/env python3
"""List the curated, source-verified dataset candidates without network access."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    catalog = json.loads((ROOT / "metadata" / "candidates.json").read_text(encoding="utf-8"))
    print(f"{len(catalog['datasets'])} reviewed dataset candidates")
    for item in catalog["datasets"]:
        print(f"{item['id']} | {item.get('tier', 'unranked')} | {item.get('status', 'candidate')} | {item['name']}")
        print(f"  Source: {item['source_url']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
