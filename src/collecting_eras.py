"""
Collecting Eras tables: how the Met's acquisition strategy and display rates shifted
from 1870 to 2026.

Reads data/clean/MetObjects_clean.csv and writes:
    data/processed/collecting_eras.csv
        decade, scope, method, objects, on_view
    data/processed/collecting_eras_departments.csv
        decade, department, objects, on_view

Rules:
- Uses AccessionYear (first 4-digit year in 1870..2026; 99.1% of the dataset).
- "On view" is the derived on_view column from derive.py (excludes Watson Library).
- "method" follows acquisitions.py's Credit Line priority, with the Met's own
  excavations (Excavation containing "MMA") broken out first.
- "department" keeps the 7 largest collecting departments plus "Other departments".
"""
import re
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "clean" / "MetObjects_clean.csv"
OUT_PATH = ROOT / "data" / "processed" / "collecting_eras.csv"
OUT_DEPT_PATH = ROOT / "data" / "processed" / "collecting_eras_departments.csv"

METHOD_ORDER = ["MMA excavations", "Purchase", "Gift", "Bequest", "Other"]
METHOD_WORDS = [
    ("Gift", r"\bgift\b"),
    ("Bequest", r"\bbequest\b"),
    ("Purchase", r"\bpurchase|\bfund\b"),
]
MMA_RE = re.compile(r"\bMMA\b")

TOP_DEPARTMENTS = [
    "Egyptian Art",
    "Greek and Roman Art",
    "European Sculpture and Decorative Arts",
    "Asian Art",
    "Drawings and Prints",
    "Photographs",
    "Costume Institute",
]
DEPT_ORDER = TOP_DEPARTMENTS + ["Other departments"]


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

    method_rank = {m: i for i, m in enumerate(METHOD_ORDER)}
    out["_mrank"] = out["method"].map(method_rank)
    out = out.sort_values(["scope", "decade", "_mrank"]).drop(columns=["_mrank"])

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    out.to_csv(OUT_PATH, index=False)

    # Department breakdown by decade
    top_set = set(TOP_DEPARTMENTS)
    df["dept_group"] = df["Department"].where(df["Department"].isin(top_set), "Other departments")
    dept_out = (
        df.groupby(["decade", "dept_group"])
        .agg(objects=("on_view", "size"), on_view=("on_view", "sum"))
        .reset_index()
        .rename(columns={"dept_group": "department"})
    )
    dept_out["on_view"] = dept_out["on_view"].astype(int)
    dept_rank = {d: i for i, d in enumerate(DEPT_ORDER)}
    dept_out["_drank"] = dept_out["department"].map(dept_rank)
    dept_out = dept_out.sort_values(["decade", "_drank"]).drop(columns=["_drank"])
    dept_out.to_csv(OUT_DEPT_PATH, index=False)

    tot_all = all_depts["objects"].sum()
    ov_all = all_depts["on_view"].sum()
    print(f"Wrote {len(out)} rows to {OUT_PATH.relative_to(ROOT)} and "
          f"{len(dept_out)} rows to {OUT_DEPT_PATH.relative_to(ROOT)} "
          f"({tot_all:,} dated objects, {ov_all:,} on view)")


if __name__ == "__main__":
    main()
