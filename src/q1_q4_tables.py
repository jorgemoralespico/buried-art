"""Generate Q1-Q4 processed tables from data/clean/MetObjects_clean.csv.

Replaces notebooks/Q1_Q4_Tables.ipynb with a standalone script that has no
Jupyter or network dependency. Run from the repo root:
    python3 src/q1_q4_tables.py
"""

from pathlib import Path
import json
import numpy as np
import pandas as pd

from derive import build_clean_table, PERIOD_LABELS
from regions import REGIONS, CODE_TO_REGION

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
CLEAN = ROOT / "data" / "clean" / "MetObjects_clean.csv"
OUT = ROOT / "data" / "processed"
COLOR_FILE = ROOT / "color" / "paintings_color.json"

REP_YEAR = dict(zip(PERIOD_LABELS, [-2000, -500, 250, 750, 1150, 1400, 1600, 1750, 1850, 1950]))


def save(df: pd.DataFrame, name: str) -> pd.DataFrame:
    df.to_csv(OUT / f"{name}.csv", index=False)
    return df


def build_q1(met: pd.DataFrame) -> pd.DataFrame:
    q1 = met.assign(
        region=met["region"].fillna("Unassigned"),
        period=met["period"].astype("object").fillna("Unknown"),
    )
    q1 = q1.groupby(["region", "period"]).size().rename("objects").reset_index()
    q1["share_of_collection"] = (q1["objects"] / q1["objects"].sum()).round(4)
    return save(q1, "q1_region_period")


def build_q2(met: pd.DataFrame) -> pd.DataFrame:
    pop = pd.read_csv(RAW / "population.csv")
    pop.columns = [c.lower() for c in pop.columns]
    value_col = next(c for c in pop.columns if c.startswith("population"))
    pop["region"] = pop["code"].map(CODE_TO_REGION)
    pop = pop.dropna(subset=["region"])

    years = np.sort(pop["year"].unique())
    rows = []
    for period, target in REP_YEAR.items():
        year = years[np.abs(years - target).argmin()]
        by_region = pop[pop["year"] == year].groupby("region")[value_col].sum()
        for region in REGIONS:
            rows.append({
                "period": period,
                "pop_year": int(year),
                "region": region,
                "population": by_region.get(region, 0),
            })

    popr = pd.DataFrame(rows)
    popr["pop_share"] = popr["population"] / popr.groupby("period")["population"].transform("sum")

    counted = met.dropna(subset=["region", "period"])
    obs = counted.groupby(["period", "region"], observed=True).size().rename("objects").reset_index()
    obs["period"] = obs["period"].astype(str)

    q2 = popr.merge(obs, on=["period", "region"], how="left").fillna({"objects": 0})
    q2["met_share"] = q2["objects"] / q2.groupby("period")["objects"].transform("sum")
    q2["ratio"] = (q2["met_share"] / q2["pop_share"]).round(3)
    q2["expected_objects"] = (q2["pop_share"] * q2.groupby("period")["objects"].transform("sum")).round(0)
    save(q2.round({"pop_share": 4, "met_share": 4, "expected_objects": 0}), "q2_region_period_vs_population")

    overall = q2.groupby("region")[["objects", "expected_objects"]].sum()
    overall["observed_over_expected"] = (overall["objects"] / overall["expected_objects"]).round(3)
    save(overall.reset_index().sort_values("observed_over_expected", ascending=False), "q2_region_overall")
    return q2


def build_q3(met: pd.DataFrame) -> pd.DataFrame:
    q3 = met.assign(
        region=met["region"].fillna("Unassigned"),
        period=met["period"].astype("object").fillna("Unknown"),
    )
    q3 = (
        q3.groupby(["region", "period"])
        .agg(objects=("Object ID", "size"), on_view=("on_view", "sum"))
        .reset_index()
    )
    q3["share_on_view"] = (q3["on_view"] / q3["objects"]).round(3)
    save(q3, "q3_on_view_region_period")

    period_order = list(met["period"].cat.categories) + ["Unknown"]
    by_period = q3.groupby("period")[["objects", "on_view"]].sum().reindex(period_order)
    by_period["share_on_view"] = (by_period["on_view"] / by_period["objects"]).round(3)
    save(by_period.reset_index(), "q3_on_view_by_period")
    return q3


def build_q4() -> pd.DataFrame:
    col = pd.DataFrame(json.loads(COLOR_FILE.read_text(encoding="utf-8")))
    col = col[~col["classification"].fillna("").str.contains("Miniatures|Drawings")]
    col = col[(col["colorfulness"] >= 3) & (col["chroma"] >= 3)]
    return save(
        col[["id", "title", "artist", "date_mid", "on_view", "hex", "lightness", "chroma", "colorfulness"]],
        "q4_paintings_color",
    )


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    met = build_clean_table(CLEAN)
    print(f"Input: {CLEAN.relative_to(ROOT)} ({len(met):,} objects)")
    build_q1(met)
    build_q2(met)
    build_q3(met)
    build_q4()
    print(f"Wrote Q1-Q4 tables to {OUT.relative_to(ROOT)}/")


if __name__ == "__main__":
    main()
