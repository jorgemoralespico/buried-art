"""
Q9 and Q10 tables: how objects came to the Met, and how many of them are on view.

Reads the cleaned + derived CSV (run clean.py and derive.py first) and writes four tables
to data/processed/:

    q9_donors.csv           top donors by number of objects given
                            donor, department, objects, on_view
    q9_methods.csv          objects by how they were acquired (gift, bequest, purchase, other)
                            method, objects, on_view
    q10_departments.csv     every department's size and how much of it is on view
                            department, objects, on_view
    q10_egypt_origin.csv    Egyptian Art objects by whether they came from an excavation
                            origin, objects, on_view

It also prints the figure in Q1's analysis: how many of the objects from 1800 on that have
no region are from Jefferson R. Burdick's collection.

Rules:
- "On view" is the on_view column from derive.py (the object has a gallery number).
- A donor is the name after "Gift of" or "Bequest of" in the Credit Line, up to the first
  comma, semicolon or year. Credit lines without either phrase have no donor.
- Exception: every credit line naming Jefferson R. Burdick counts as his: his gift, his bequest,
  and the cards the Met later bought with his bequest (39,213 objects). This is the same rule as
  Milestone5/scripts/prepare-q12.js, so the Donors charts all show the same Burdick total.
- The acquisition method is the first of these words to appear in the Credit Line:
  gift, bequest, purchase/purchased, fund. A line with none of them is "Other or not stated".
  So "Rogers Fund and Edward S. Harkness Gift" counts as a purchase, because "Fund" comes first.
- An Egyptian Art object's origin comes from its Excavation field: "MMA excavations..." is the
  Met's own excavations, any other value naming an excavation is another excavator's dig
  (objects the Met received through the division of finds, gifts or purchases), and the rest
  have no excavation record.
"""
import re
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "clean" / "MetObjects_clean.csv"
OUT = ROOT / "data" / "processed"

TOP_DONORS = 15

# Donor names that are the same family or institution under different spellings
DONOR_ALIASES = {
    "Mrs. H. O. Havemeyer": "H. O. Havemeyer family",
    "Mr. and Mrs. H. O. Havemeyer": "H. O. Havemeyer family",
    "H. O. Havemeyer": "H. O. Havemeyer family",
    "the Brooklyn Museum": "Brooklyn Museum",
}
BURDICK = "Jefferson R. Burdick"
NOT_A_DONOR = {"the artist", "the artists", "various donors", "anonymous"}

DONOR_PATTERN = re.compile(r"(?:Gift|Bequest) of (.+?)(?:,|;|\s\d{4}|$)")
METHOD_WORDS = [("Gift", r"\bgift\b"), ("Bequest", r"\bbequest\b"),
                ("Purchase (museum funds)", r"\bpurchase|\bfund\b")]


def donor_of(credit_line):
    if "burdick" in credit_line.lower():
        return BURDICK
    match = DONOR_PATTERN.search(credit_line)
    if not match:
        return None
    name = match.group(1).strip()
    name = DONOR_ALIASES.get(name, name)
    return None if name.lower() in NOT_A_DONOR else name


def method_of(credit_line):
    text = credit_line.lower()
    found = [(m.start(), label) for label, pattern in METHOD_WORDS
             for m in [re.search(pattern, text)] if m]
    return min(found)[1] if found else "Other or not stated"


def origin_of(excavation):
    if not isinstance(excavation, str) or "excavation" not in excavation.lower():
        return "No excavation record"
    if excavation.startswith("MMA excavations"):
        return "The Met's own excavations"
    return "Other excavators"


def count(df, key):
    out = df.groupby(key).agg(objects=("on_view", "size"), on_view=("on_view", "sum"))
    out["on_view"] = out["on_view"].astype(int)
    return out.sort_values("objects", ascending=False)


def main():
    df = pd.read_csv(DATA_PATH, dtype=str, low_memory=False,
                     usecols=["Department", "Credit Line", "Excavation", "on_view", "region", "period"])
    df["on_view"] = df["on_view"] == "True"
    credit = df["Credit Line"].fillna("")

    # Q9: donors
    df["donor"] = credit.map(donor_of)
    donors = count(df.dropna(subset=["donor"]), "donor").head(TOP_DONORS)
    main_department = (df.dropna(subset=["donor"]).groupby("donor")["Department"]
                         .agg(lambda s: s.value_counts().index[0]))
    donors.insert(0, "department", main_department.reindex(donors.index))
    donors.to_csv(OUT / "q9_donors.csv")

    # Q9: acquisition methods
    df["method"] = credit.map(method_of)
    count(df, "method").to_csv(OUT / "q9_methods.csv")

    # Q10: departments, and Egyptian Art by origin
    count(df, "Department").rename_axis("department").to_csv(OUT / "q10_departments.csv")
    egypt = df[df["Department"] == "Egyptian Art"].copy()
    egypt["origin"] = egypt["Excavation"].map(origin_of)
    count(egypt, "origin").to_csv(OUT / "q10_egypt_origin.csv")

    # Q1 text: how many of the objects from 1800 on with no region are Burdick's trading cards
    recent_unassigned = df[df["region"].isna() & df["period"].isin(["1800–1900", "1900–present"])]
    burdick = (recent_unassigned["donor"] == "Jefferson R. Burdick").sum()
    print(f"Q1: {burdick:,} of {len(recent_unassigned):,} objects from 1800 on with no region "
          f"are from Burdick's collection ({burdick / len(recent_unassigned):.1%})\n")

    print(donors, "\n")
    print(pd.read_csv(OUT / "q9_methods.csv"), "\n")
    print(pd.read_csv(OUT / "q10_egypt_origin.csv"))


if __name__ == "__main__":
    main()
