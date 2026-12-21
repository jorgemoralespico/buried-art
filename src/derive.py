"""Functions for deriving various features from the dataset columns"""

import re
import numpy as np
import pandas as pd

from regions import DEPARTMENT_TO_REGION, NA, LA, TERM_TO_REGION


# helper functions
def is_filled(series):
    s = series.astype("string").str.replace("|", "", regex=False).str.strip()
    return series.notna() & s.ne("")


def first_value(series):
    """First entry of piped multi-value fields"""
    def pick(v):
        if not isinstance(v, str):
            return None
        for part in v.split("|"):
            if part.strip():
                return part.strip()
        return None
    return series.map(pick)


def load_met(path):
    usecols = ["Object ID", "Object Number", "Is Highlight", "Is Public Domain", "Gallery Number",
               "Department", "AccessionYear", "Object Name", "Title", "Culture", "Period",
               "Artist Display Name", "Artist Nationality", "Artist Gender", "Object Date",
               "Object Begin Date", "Object End Date", "Medium", "Dimensions", "Credit Line",
               "Country", "Region", "Classification", "Tags"]
    return pd.read_csv(path, dtype=str, usecols=usecols, low_memory=False, encoding="utf-8-sig")


# On view (exclude non-gallery research spaces like Watson Library)
NON_GALLERY_LOCATIONS = {"watson library"}

def add_on_view(df):
    gallery = df["Gallery Number"].astype("string").str.replace("|", "", regex=False).str.strip()
    df["on_view"] = is_filled(df["Gallery Number"]) & ~gallery.str.lower().isin(NON_GALLERY_LOCATIONS)
    df["is_highlight"] = df["Is Highlight"].eq("True")
    return df


# Period Binning
PERIOD_EDGES = [-np.inf, -1000, 1, 500, 1000, 1300, 1500, 1700, 1800, 1900, np.inf]
PERIOD_LABELS = ["Before 1000 BCE", "1000–1 BCE", "1–500", "500–1000", "1000–1300",
                 "1300–1500", "1500–1700", "1700–1800", "1800–1900", "1900–present"]

def add_dates(df):
    b = pd.to_numeric(df["Object Begin Date"], errors="coerce")
    e = pd.to_numeric(df["Object End Date"], errors="coerce")
    bad = (e < b) | (e > 2026) | ((b == 0) & (e == 0)) | b.isna() | e.isna()
    df["date_problem"] = np.select(
        [b.isna() | e.isna(), (b == 0) & (e == 0), e < b, e > 2026],
        ["missing", "both zero", "end before begin", "end in future"], default="")
    df["date_mid"] = ((b + e) / 2).where(~bad)
    df["period"] = pd.cut(df["date_mid"], PERIOD_EDGES, labels=PERIOD_LABELS, right=False)
    return df

# Region matching, with special handling of -american, since it spans both North American and South American.
_MAX_WORDS = max(len(term.split()) for term in TERM_TO_REGION) 
_LATAM_AMERICAN = ("south american", "central american", "latin american")

def _lookup(text):
    t = text.strip(" ?.").lower()  
    t = re.sub(r"\s+peoples?$", "", t)
    if t in TERM_TO_REGION:
        return TERM_TO_REGION[t]
    if t.endswith(_LATAM_AMERICAN):
        return LA
    if re.search(r"[-\s]american$", t):
        return NA
    words = re.findall(r"[\w'’-]+", t)
    for i in range(len(words)):
        for n in range(min(_MAX_WORDS, len(words) - i), 0, -1):
            phrase = " ".join(words[i:i + n])
            if phrase in TERM_TO_REGION:
                return TERM_TO_REGION[phrase]
    return None


def region_from_text(value):
    """Region for one Country/Culture/Nationality string, or None. Uses the first entry of pipe-delimited values and the part before the first comma 
    ('Greek, Attic' -> 'greek'). Values offering alternatives ('American or European') get a region only if every alternative maps to the same one."""
    if not isinstance(value, str):
        return None
    entry = next((p for p in value.split("|") if p.strip()), "")
    entry = entry.split(",")[0].split(";")[0].split("(")[0].strip()
    if not entry or entry.lower() in {"unknown", "undetermined"}:
        return None
    options = [o for o in re.split(r"\s+or\s+|/", entry) if o.strip()]
    regions = {_lookup(o) for o in options}
    return regions.pop() if len(regions) == 1 else None


def add_region(df):
    """region = first field that yields a region, in order: Country, Culture, Artist Nationality, Department, only for single-region departments (like Egyptian Art)"""
    df["region"] = None
    df["region_source"] = "unassigned"
    for field, label in [("Country", "country"), ("Culture", "culture"),
                         ("Artist Nationality", "nationality")]:
        uniques = df[field].dropna().unique()
        mapping = {u: region_from_text(u) for u in uniques}
        found = df[field].map(mapping)
        take = df["region"].isna() & found.notna()
        df.loc[take, "region"] = found[take]
        df.loc[take, "region_source"] = label
    dept = df["Department"].map(DEPARTMENT_TO_REGION)
    take = df["region"].isna() & dept.notna()
    df.loc[take, "region"] = dept[take]
    df.loc[take, "region_source"] = "department"
    return df


# artists
def add_artist(df):
    """artist = first listed in Artist Display Name (blank -> None). 'No artist listed'  anonymous, workshop or cultural works with no named maker"""
    df["artist"] = first_value(df["Artist Display Name"])
    return df

def build_clean_table(path):
    df = load_met(path)
    for step in (add_on_view, add_dates, add_region, add_artist):
        df = step(df)
    return df


DERIVED = ["on_view", "is_highlight", "date_mid", "date_problem", "period",
           "region", "region_source", "artist"]

# save csv with derived cols
def save_derived(path, out=None):
    full = pd.read_csv(path, dtype=str, keep_default_na=False, encoding="utf-8-sig")
    derived = build_clean_table(path)[DERIVED]
    full = full.drop(columns=DERIVED, errors="ignore").join(derived)
    full.to_csv(out or path, index=False)
    print(f"Wrote {len(full):,} rows with derived columns to {out or path}")

if __name__ == "__main__":
    import sys
    save_derived(sys.argv[1] if len(sys.argv) > 1 else "data/clean/MetObjects_clean.csv")
