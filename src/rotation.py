#!/usr/bin/env python3
"""
Rotation summary table: 1 snapshot vs. multi-year rotation (2021-2026) by department.

Reads:
    data/snapshots/probe/meta.csv + YYYY-MM-DD.csv (from src/fetch_rotation_probe.py)
    data/clean/MetObjects_clean.csv

Writes:
    data/processed/rotation_departments.csv
        department, collection, single_snapshot, ever_on_view,
        permanent_all_snaps, only_once, snapshots_count, span_label
"""
import csv
from collections import Counter
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
PROBE_DIR = ROOT / "data" / "snapshots" / "probe"
CLEAN_PATH = ROOT / "data" / "clean" / "MetObjects_clean.csv"
OUT_PATH = ROOT / "data" / "processed" / "rotation_departments.csv"


def main():
    meta = pd.read_csv(PROBE_DIR / "meta.csv")
    snaps = {}
    for _, r in meta.iterrows():
        if not r["has_gallery"] or int(r["on_view"]) == 0:
            continue
        date = str(r["date"])
        path = PROBE_DIR / f"{date}.csv"
        if not path.exists():
            continue
        with open(path, encoding="utf-8") as f:
            snaps[date] = {row["Object ID"] for row in csv.DictReader(f)}

    dates = sorted(snaps.keys())
    n_snaps = len(dates)
    if n_snaps < 2:
        raise RuntimeError(f"Need at least 2 usable snapshots in {PROBE_DIR}")

    latest = dates[-1]
    span_label = f"{dates[0][:4]}–{dates[-1][:4]}"

    appearances = Counter()
    for d in dates:
        for oid in snaps[d]:
            appearances[oid] += 1

    clean = pd.read_csv(
        CLEAN_PATH,
        dtype=str,
        usecols=["Object ID", "Department"],
        low_memory=False,
        encoding="utf-8-sig",
    )
    dept_map = dict(zip(clean["Object ID"], clean["Department"]))
    dept_totals = clean["Department"].value_counts().to_dict()

    rows = []
    for dept, collection in dept_totals.items():
        ever = [oid for oid in appearances if dept_map.get(oid) == dept]
        single = sum(1 for oid in snaps[latest] if dept_map.get(oid) == dept)
        permanent = sum(1 for oid in ever if appearances[oid] == n_snaps)
        only_once = sum(1 for oid in ever if appearances[oid] == 1)
        rows.append({
            "department": dept,
            "collection": int(collection),
            "single_snapshot": int(single),
            "ever_on_view": int(len(ever)),
            "permanent_all_snaps": int(permanent),
            "only_once": int(only_once),
            "snapshots_count": n_snaps,
            "span_label": span_label,
        })

    out = pd.DataFrame(rows).sort_values("ever_on_view", ascending=False)
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(OUT_PATH, index=False)
    print(f"Wrote {len(out)} departments to {OUT_PATH.relative_to(ROOT)} "
          f"({n_snaps} snapshots, {span_label}; {len(appearances):,} unique objects ever on view)")


if __name__ == "__main__":
    main()
