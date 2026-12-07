"""
Highlights page: the Met's "highlight" objects by department, and how many are on view.

Reads the cleaned + derived CSV (run clean.py and derive.py first) and writes
data/processed/highlights.csv with one row per department:

    department, objects, on_view

"Highlight" is the dataset's Is Highlight flag, which marks objects the Met treats as highlights
of its collection. "On view" is the on_view column from derive.py.
"""
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "clean" / "MetObjects_clean.csv"
OUTPUT_PATH = ROOT / "data" / "processed" / "highlights.csv"


def main():
    df = pd.read_csv(DATA_PATH, dtype=str, low_memory=False,
                     usecols=["Department", "is_highlight", "on_view"])
    highlights = df[df["is_highlight"] == "True"].copy()
    highlights["on_view"] = highlights["on_view"] == "True"

    out = (highlights.groupby("Department")
                     .agg(objects=("on_view", "size"), on_view=("on_view", "sum"))
                     .rename_axis("department")
                     .sort_values("objects", ascending=False))
    out["on_view"] = out["on_view"].astype(int)
    out.to_csv(OUTPUT_PATH)
    print(f"{out['objects'].sum():,} highlights, {out['on_view'].sum():,} on view")
    print(out)


if __name__ == "__main__":
    main()
