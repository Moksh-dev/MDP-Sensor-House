#!/usr/bin/env python3
"""Acquire approved public datasets without overwriting existing raw files."""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
import urllib.error
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
PROJECT = ROOT.parent.parent
MANIFEST = ROOT / "manifest.json"
EVENTS = ROOT / "metadata" / "acquisition_events.jsonl"
USER_AGENT = "MDP-Sensor-House-Dataset-Research/1.0 (academic dataset acquisition)"


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def record(event: dict) -> None:
    EVENTS.parent.mkdir(parents=True, exist_ok=True)
    with EVENTS.open("a", encoding="utf-8") as stream:
        stream.write(json.dumps({"timestamp_utc": timestamp(), **event}, ensure_ascii=False) + "\n")


def safe_extract(archive: Path, destination: Path) -> tuple[bool, str]:
    """Extract to interim only, rejecting path traversal and never merging over files."""
    if destination.exists():
        return False, "extraction folder already exists; preserved"
    destination.mkdir(parents=True, exist_ok=False)
    try:
        with zipfile.ZipFile(archive) as zf:
            bad = zf.testzip()
            if bad:
                raise zipfile.BadZipFile(f"CRC failure in {bad}")
            base = destination.resolve()
            for member in zf.infolist():
                name = PurePosixPath(member.filename)
                if name.is_absolute() or ".." in name.parts:
                    raise ValueError(f"unsafe archive member: {member.filename}")
                target = (destination / Path(*name.parts)).resolve()
                if target != base and base not in target.parents:
                    raise ValueError(f"unsafe archive member: {member.filename}")
            zf.extractall(destination)
        return True, "archive extracted and CRC-verified"
    except Exception:
        shutil.rmtree(destination, ignore_errors=True)
        raise


def download(url: str, target: Path, limit_bytes: int) -> tuple[str, int, str]:
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        return "skipped_existing", target.stat().st_size, sha256(target)
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
    temporary = target.with_name(target.name + ".part")
    if temporary.exists():
        temporary.unlink()
    total = 0
    try:
        with urllib.request.urlopen(request, timeout=90) as response, temporary.open("xb") as output:
            declared = response.headers.get("Content-Length")
            if declared and int(declared) > limit_bytes:
                raise ValueError(f"server reports {declared} bytes; exceeds per-file cap {limit_bytes}")
            while True:
                chunk = response.read(1024 * 1024)
                if not chunk:
                    break
                total += len(chunk)
                if total > limit_bytes:
                    raise ValueError(f"download exceeded per-file cap {limit_bytes}")
                output.write(chunk)
        if total == 0:
            raise ValueError("server returned an empty file")
        if zipfile.is_zipfile(temporary):
            with zipfile.ZipFile(temporary) as zf:
                bad = zf.testzip()
                if bad:
                    raise zipfile.BadZipFile(f"CRC failure in {bad}")
        digest = sha256(temporary)
        temporary.replace(target)
        return "downloaded_verified", total, digest
    except Exception:
        if temporary.exists():
            temporary.unlink()
        raise


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--max-file-mb", type=float, default=500.0, help="maximum bytes to accept per file (default: 500 MiB)")
    parser.add_argument("--only", action="append", help="dataset ID; repeat to select more than one")
    args = parser.parse_args()
    limit = int(args.max_file_mb * 1024 * 1024)
    if limit <= 0:
        parser.error("--max-file-mb must be positive")

    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    selected = set(args.only or [])
    results: list[dict] = []
    failed = False
    for dataset in manifest["datasets"]:
        if selected and dataset["id"] not in selected:
            continue
        url = dataset.get("download_url")
        if not url:
            continue
        raw_dir = ROOT / "raw" / dataset["category"]
        filename = dataset.get("raw_filename") or url.split("?", 1)[0].rstrip("/").rsplit("/", 1)[-1]
        files_to_get = [{"filename": filename, "url": url, "role": "primary"}, *dataset.get("supporting_files", [])]
        local_entries = {item["path"]: item for item in dataset.get("local_files", [])}
        extracted = dataset.get("extracted")
        dataset_failed = False
        for source_file in files_to_get:
            file_url = source_file["url"]
            target = raw_dir / dataset["id"] / source_file["filename"]
            if not target.suffix:
                target = target.with_suffix(".zip")
            try:
                status, size, digest = download(file_url, target, limit)
                file_entry = {
                    "path": str(target.relative_to(PROJECT)).replace("\\", "/"),
                    "format": target.suffix.lstrip(".").upper(),
                    "size_bytes": size,
                    "sha256": digest,
                    "verified": True,
                    "role": source_file.get("role", "supporting"),
                }
                local_entries[file_entry["path"]] = file_entry
                if source_file.get("role") == "primary" and zipfile.is_zipfile(target):
                    extracted_path = ROOT / "interim" / dataset["id"]
                    did_extract, note = safe_extract(target, extracted_path)
                    extracted = {"path": str(extracted_path.relative_to(PROJECT)).replace("\\", "/"), "created": did_extract, "note": note}
                event = {"dataset_id": dataset["id"], "file_role": source_file.get("role", "supporting"), "status": status, "url": file_url, "file": file_entry}
                record(event)
                results.append(event)
                print(f"{dataset['id']} / {source_file['filename']}: {status} ({size:,} bytes, SHA-256 {digest})")
            except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError, OSError, zipfile.BadZipFile) as exc:
                failed = True
                dataset_failed = True
                dataset["last_failure"] = {"at_utc": timestamp(), "url": file_url, "reason": str(exc)}
                event = {"dataset_id": dataset["id"], "file_role": source_file.get("role", "supporting"), "status": "failed_or_pending", "url": file_url, "reason": str(exc)}
                record(event)
                results.append(event)
                print(f"{dataset['id']} / {source_file['filename']}: FAILED/PENDING — {exc}", file=sys.stderr)

        dataset["local_files"] = list(local_entries.values())
        primary_entry = next((item for item in dataset["local_files"] if item.get("role") == "primary"), None)
        if primary_entry:
            dataset["sha256"] = primary_entry["sha256"]
            dataset["size_bytes"] = primary_entry["size_bytes"]
        if dataset_failed:
            dataset["status"] = "failed_or_pending"
        else:
            dataset["status"] = "acquired_verified"
            dataset.pop("last_failure", None)
            dataset["acquired_at_utc"] = timestamp()
            if extracted:
                dataset["extracted"] = extracted

    MANIFEST.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Recorded {len(results)} acquisition events in {EVENTS.relative_to(PROJECT)}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
