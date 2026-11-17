import sys
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
from derive import PERIOD_LABELS  # chronological order of the period column

DATA_PATH = ROOT / "data" / "clean" / "MetObjects_clean.csv"
OUTPUT_PATH = ROOT / "data" / "processed" / "gender_by_period.csv"


def main():
    df = pd.read_csv(DATA_PATH, dtype=str, low_memory=False,
                     usecols=["period", "Artist Display Name", "Artist Gender"])

    periods = {p: {"objects": 0, "with_artist": 0,
                   "female_objects": 0, "female_credits": 0}
               for p in PERIOD_LABELS}

    for _, row in df.iterrows():
        period = row["period"]
        name = row["Artist Display Name"]
        gender = row["Artist Gender"]
        
        if pd.isna(period):  # missing or broken date
            continue
        
        stats = periods[period]
        stats["objects"] += 1
        if isinstance(name, str):
            stats["with_artist"] += 1
        n = gender.count("Female") if isinstance(gender, str) else 0
        stats["female_credits"] += n
        stats["female_objects"] += n > 0

    out = pd.DataFrame.from_dict(periods, orient="index")
    out.index.name = "period"
    out.to_csv(OUTPUT_PATH)
    print(out)

if __name__ == "__main__":
    main()
