"""
Q5 table: how many objects each artist has in the collection and on view.

Reads the cleaned + derived CSV (run clean.py and derive.py first) and writes
data/processed/q5_artists.csv with one row per artist:

    artist, department, in_collection, on_view

Rules:
- An object can credit several people ("A|B"); each credited person gets the object once.
- Only people credited as the maker count (Artist, Maker, Designer, Engraver, ...).
  Authors, publishers, printers, sitters, subjects and former attributions are dropped,
  which removes names like Shakespeare and Ovid (authors of illustrated books).
- Anonymous / unidentified credits and culture-level attributions
  ("Yoruba artist", "Moche artist(s)") are dropped because they are not individual artists.
- Name variants of the same person are merged on their ULAN or Wikidata ID when one exists.
  The CSV uses "(not assigned)" for a missing ULAN ID, so only real URLs count as IDs.
- Louis C. Tiffany and his own firms (Tiffany Studios, Tiffany Glass and Decorating Company, ...)
  count as one maker; Tiffany & Co. stays separate.
- department = the department holding most of that artist's objects.
"""
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "clean" / "MetObjects_clean.csv"
OUTPUT_PATH = ROOT / "data" / "processed" / "q5_artists.csv"

# The four artist columns are lists separated by "|", lined up person by person
LIST_COLUMNS = ["Artist Display Name", "Artist Role", "Artist ULAN URL", "Artist Wikidata URL"]

MAKER_ROLES = (r"artist|maker|designer|engraver|lithographer|illustrator|etcher|decorator|architect"
               r"|draftsman|draughtsman|modeler|printmaker|calligrapher|armorer|photographer|painter"
               r"|sculptor|potter|carver|smith|weaver|embroiderer|jeweler|medalist|enamel|gilder")
NOT_MAKER_ROLES = r"former attribution|person in|subject|sitter"
# Louis C. Tiffany's own firms: most of their objects also credit him by name, so they count as one
# maker (each object once). Tiffany & Co., his father's jewelry and silver firm, stays separate.
TIFFANY_NAMES = ["Louis C. Tiffany", "Tiffany Studios", "Tiffany Glass and Decorating Company",
                 "Tiffany Glass Company", "Tiffany Furnaces", "Louis C. Tiffany & Co.",
                 "Louis C. Tiffany Studios Corporation, 1932-ca. 1938"]
TIFFANY_LABEL = "Louis C. Tiffany and Tiffany Studios"

NOT_INDIVIDUAL = (r"anonymous|unknown|unidentified|^various|not assigned|artist\(s\)|artists"
                  r"|guild|workshop| artist$|blacksmith$| type$")


def main():
    df = pd.read_csv(DATA_PATH, low_memory=False,
                     usecols=["Object ID", "Department", "on_view"] + LIST_COLUMNS)
    df = df[df["Artist Display Name"].notna()].copy()

    # one row per credited person
    for col in LIST_COLUMNS:
        df[col] = df[col].fillna("").astype(str).str.split("|")
    lined_up = df[LIST_COLUMNS].apply(lambda row: len({len(v) for v in row}) == 1, axis=1)
    credits = df[lined_up].explode(LIST_COLUMNS, ignore_index=True)
    for col in LIST_COLUMNS:
        credits[col] = credits[col].str.strip()

    # keep makers who are individual artists
    role = credits["Artist Role"].str.lower()
    name = credits["Artist Display Name"]
    is_maker = role.str.contains(MAKER_ROLES) & ~role.str.contains(NOT_MAKER_ROLES)
    is_individual = (name != "") & ~name.str.contains(NOT_INDIVIDUAL, case=False)
    credits = credits[is_maker & is_individual].copy()

    # merge name variants on ULAN / Wikidata IDs
    ulan = credits["Artist ULAN URL"].str.startswith("http")
    wiki = credits["Artist Wikidata URL"].str.startswith("http")
    credits["key"] = np.where(ulan, credits["Artist ULAN URL"],
                     np.where(wiki, credits["Artist Wikidata URL"], credits["Artist Display Name"]))
    # combine Louis C. Tiffany with his firms before counting, so an object credited to both counts once
    is_tiffany = credits["Artist Display Name"].isin(TIFFANY_NAMES)
    credits.loc[is_tiffany, ["key", "Artist Display Name"]] = TIFFANY_LABEL

    credits = credits.drop_duplicates(["Object ID", "key"])

    by_artist = credits.groupby("key").agg(
        artist=("Artist Display Name", lambda s: s.value_counts().index[0]),   # most common spelling
        department=("Department", lambda s: s.value_counts().index[0]),
        in_collection=("Object ID", "size"),
        on_view=("on_view", "sum"),
    )
    by_artist["on_view"] = by_artist["on_view"].astype(int)
    by_artist = by_artist.sort_values(["on_view", "in_collection"], ascending=False)

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    by_artist.to_csv(OUTPUT_PATH, index=False)
    print(f"Wrote {len(by_artist):,} artists to {OUTPUT_PATH.relative_to(ROOT)}")
    print(f"  {by_artist['in_collection'].sum():,} credits in the collection, "
          f"{by_artist['on_view'].sum():,} on view, "
          f"{(by_artist['on_view'] > 0).sum():,} artists with something on view")


if __name__ == "__main__":
    main()
