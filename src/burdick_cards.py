"""
Q9 card strip: a dozen example trading cards from the Jefferson R. Burdick Collection,
with their image links from the Met Collection API.

Reads the cleaned CSV (run clean.py first), picks two public-domain Burdick cards from each
of six series in a fixed order, asks the Met Collection API for each card's image, and writes
Milestone5/public/data/q9_burdick_cards.json:

    [{"id", "title", "date", "maker", "img", "url"}, ...]

It needs an internet connection, so run_pipeline.sh does not run it (like the Q4 colors).
Run it from the repo root:  python src/burdick_cards.py
The page only links to the Met's images; nothing is downloaded or stored here.
"""
import json
import time
import urllib.request
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "clean" / "MetObjects_clean.csv"
OUTPUT_PATH = ROOT / "Milestone5" / "public" / "data" / "q9_burdick_cards.json"
API = "https://collectionapi.metmuseum.org/public/collection/v1/objects/{}"

# Series to sample, by words in the title or object name; two cards each, lowest Object ID first
SERIES = ["Baseball", "Birds", "Fish", "Flags", "Actresses", "Champions"]
PER_SERIES = 2


def fetch(object_id):
    with urllib.request.urlopen(API.format(object_id), timeout=20) as response:
        return json.load(response)


def main():
    df = pd.read_csv(DATA_PATH, dtype=str, low_memory=False,
                     usecols=["Object ID", "Credit Line", "Is Public Domain",
                              "Object Name", "Title", "Object Date", "Artist Display Name"])
    burdick = df[df["Credit Line"].fillna("").str.contains("Gift of Jefferson R. Burdick")
                 & (df["Is Public Domain"] == "True")].copy()
    burdick["id"] = burdick["Object ID"].astype(int)
    text = burdick["Title"].fillna("") + " " + burdick["Object Name"].fillna("")

    cards = []
    for series in SERIES:
        found = 0
        for _, row in burdick[text.str.contains(series, case=False)].sort_values("id").iterrows():
            try:
                record = fetch(row["id"])
            except Exception as error:          # skip objects the API cannot serve
                print(f"  skipped {row['id']}: {error}")
                continue
            time.sleep(0.2)                     # stay well under the API's rate limit
            if not record.get("primaryImageSmall"):
                continue
            cards.append({
                "id": int(row["id"]),
                "title": row["Title"],
                "date": row["Object Date"],
                "maker": (row["Artist Display Name"] or "").split("|")[0] if isinstance(row["Artist Display Name"], str) else "",
                "img": record["primaryImageSmall"],
                "url": record.get("objectURL") or f"https://www.metmuseum.org/art/collection/search/{row['id']}",
            })
            found += 1
            if found == PER_SERIES:
                break
        print(f"{series}: {found} cards")

    OUTPUT_PATH.write_text(json.dumps(cards, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"Wrote {len(cards)} cards to {OUTPUT_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
