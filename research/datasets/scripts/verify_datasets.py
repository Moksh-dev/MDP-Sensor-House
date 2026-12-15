#!/usr/bin/env python3
"""Verify local raw files against manifest sizes, hashes and archive checksums."""
from __future__ import annotations

import hashlib
import io
import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECT = ROOT.parent.parent
MANIFEST = ROOT / "manifest.json"


def digest(path: Path) -> str:
    value = hashlib.sha256()
    with path.open("rb") as stream:
        for part in iter(lambda: stream.read(1024 * 1024), b""):
            value.update(part)
    return value.hexdigest()


def check_nested_archives(archive: zipfile.ZipFile, dataset_id: str, failures: list[str], depth: int = 0) -> None:
    if depth >= 4:
        return
    for info in archive.infolist():
        if info.is_dir() or Path(info.filename).suffix.lower() != ".zip":
            continue
        try:
            with zipfile.ZipFile(io.BytesIO(archive.read(info.filename))) as nested:
                bad = nested.testzip()
                if bad:
                    failures.append(f"{dataset_id}: nested archive CRC failure at {info.filename}!{bad}")
                check_nested_archives(nested, dataset_id, failures, depth + 1)
        except (OSError, zipfile.BadZipFile) as exc:
            failures.append(f"{dataset_id}: invalid nested archive {info.filename}: {exc}")


def main() -> int:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    failures = []
    checked = 0
    for dataset in manifest.get("datasets", []):
        for item in dataset.get("local_files", []):
            path = PROJECT / Path(item["path"])
            checked += 1
            if not path.is_file():
                failures.append(f"{dataset['id']}: missing {path}")
                continue
            actual_size = path.stat().st_size
            actual_hash = digest(path)
            if actual_size != item.get("size_bytes"):
                failures.append(f"{dataset['id']}: size mismatch for {path}")
            if actual_hash != item.get("sha256"):
                failures.append(f"{dataset['id']}: SHA-256 mismatch for {path}")
            if zipfile.is_zipfile(path):
                with zipfile.ZipFile(path) as archive:
                    bad = archive.testzip()
                    if bad:
                        failures.append(f"{dataset['id']}: archive CRC failure at {bad}")
                    check_nested_archives(archive, dataset["id"], failures)
            print(f"{dataset['id']}: {'OK' if path.exists() else 'MISSING'} | {actual_size:,} bytes | SHA-256 {actual_hash}")
    print(f"Checked {checked} local files")
    if failures:
        for issue in failures:
            print(f"ERROR: {issue}")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
