#!/usr/bin/env python3
"""Calculate documented weighted dataset suitability scores and export a rating matrix."""
from __future__ import annotations

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RATINGS_PATH = ROOT / "metadata" / "suitability_ratings.json"
CANDIDATES_PATH = ROOT / "metadata" / "candidates.json"
OUTPUT = ROOT / "metadata" / "suitability_scores.csv"


def tier(score: int) -> str:
    if score >= 75:
        return "Tier 1"
    if score >= 55:
        return "Tier 2"
    if score >= 35:
        return "Tier 3"
    return "Tier 4"


def main() -> int:
    rating_data = json.loads(RATINGS_PATH.read_text(encoding="utf-8"))
    weights = rating_data["weights"]
    criteria = list(weights)
    candidates = json.loads(CANDIDATES_PATH.read_text(encoding="utf-8"))
    by_id = {item["id"]: item for item in candidates["datasets"]}
    missing = set(by_id) - set(rating_data["dataset_ratings"])
    if missing:
        raise SystemExit(f"Missing criterion ratings for: {', '.join(sorted(missing))}")
    extra = set(rating_data["dataset_ratings"]) - set(by_id)
    if extra:
        raise SystemExit(f"Ratings have no candidate record for: {', '.join(sorted(extra))}")

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("w", encoding="utf-8", newline="") as stream:
        fields = ["id", "name", *criteria, "weighted_score", "tier", "rating_basis"]
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        for dataset in candidates["datasets"]:
            rated = rating_data["dataset_ratings"][dataset["id"]]
            scores = rated["ratings"]
            if set(scores) != set(criteria) or any(not 0 <= float(value) <= 5 for value in scores.values()):
                raise SystemExit(f"Invalid or incomplete 0–5 ratings for {dataset['id']}")
            raw_score = sum(weights[key] * float(scores[key]) / 5 for key in criteria)
            score = round(raw_score)
            dataset["score"] = score
            dataset["tier"] = tier(score)
            dataset["criterion_ratings"] = scores
            dataset["rating_basis"] = rated["basis"]
            writer.writerow({"id": dataset["id"], "name": dataset["name"], **scores, "weighted_score": f"{raw_score:.1f}", "tier": dataset["tier"], "rating_basis": rated["basis"]})
    CANDIDATES_PATH.write_text(json.dumps(candidates, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Calculated scores for {len(candidates['datasets'])} candidates; matrix: {OUTPUT.relative_to(ROOT.parent.parent)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
