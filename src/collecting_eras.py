"""
Collecting Eras table: how the Met's acquisition strategy and display rates shifted
from 1870 to 2026.

Reads data/clean/MetObjects_clean.csv and writes:
    data/processed/collecting_eras.csv
        decade, scope, method, objects, on_view

Rules:
- Uses AccessionYear (first 4-digit year in 1870..2026; 99.1% of the dataset).
- "On view" is the derived on_view column from derive.py (excludes Watson Library).
- "method" follows acquisitions.py's Credit Line priority, with the Met's own
  excavations (Excavation containing "MMA") broken out first so expedition-era
  collecting is visible alongside museum purchases and gifts.
- Outputs two scopes: "All departments" and "Without Egyptian Art".
"""
import re
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "clean" / "MetObjects_clean.csv"
OUT_PATH = ROOT / "data" / "processed" / "collecting_eras.csv"

METHOD_ORDER = ["MMA excavations", "Purchase", "Gift", "Bequest", "Other"]
METHOD_WORDS = [
    ("Gift", r"\bgift\b"),
    ("Bequest", r"\bbequest\b"),
    ("Purchase", r"\bpurchase|\bfund\b"),
]
MMA_RE = re.compile(r"\bMMA\b")


def classify_method(credit, excavation):
    if excavation and MMA_RE.search(excavation):
        return "MMA excavations"
    text = credit.lower()
    found = [
        (m.start(), label)
        for label, pattern in METHOD_WORDS
        for m in [re.search(pattern, text)]
        if m
    ]
    return min(found)[1] if found else "Other"


def summarize(df, scope_label):
    grouped = (
        df.groupby(["decade", "method"])
        .agg(objects=("on_view", "size"), on_view=("on_view", "sum"))
        .reset_index()
    )
    grouped["on_view"] = grouped["on_view"].astype(int)
    grouped.insert(1, "scope", scope_label)
    return grouped


def main():
    df = pd.read_csv(
        DATA_PATH,
        dtype=str,
        usecols=["AccessionYear", "Department", "Credit Line", "Excavation", "on_view"],
        low_memory=False,
        encoding="utf-8-sig",
    )
    df["on_view"] = df["on_view"] == "True"
    df["Credit Line"] = df["Credit Line"].fillna("")
    df["Excavation"] = df["Excavation"].fillna("")

    yr = df["AccessionYear"].fillna("").str.extract(r"(\d{4})")[0]
    df["acc_year"] = pd.to_numeric(yr, errors="coerce")
    df = df[df["acc_year"].between(1870, 2026)].copy()
    df["decade"] = (df["acc_year"] // 10 * 10).astype(int)
    df["method"] = [
        classify_method(c, e) for c, e in zip(df["Credit Line"], df["Excavation"])
    ]

    all_depts = summarize(df, "All departments")
    no_egypt = summarize(df[df["Department"] != "Egyptian Art"], "Without Egyptian Art")
    out = pd.concat([all_depts, no_egypt], ignore_index=True)

    # Keep deterministic decade + method ordering
    method_rank = {m: i for i, m in enumerate(METHOD_ORDER)}
    out["_mrank"] = out["method"].map(method_rank)
    out = out.sort_values(["scope", "decade", "_mrank"]).drop(columns=["_mrank"])

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(OUT_PATH, index=False)

    tot_all = all_depts["objects"].sum()
    ov_all = all_depts["on_view"].sum()
    print(f"Wrote {len(out)} rows to {OUT_PATH.relative_to(ROOT)} "
          f"({tot_all:,} dated objects, {ov_all:,} on view)")


if __name__ == "__main__":
    main()
