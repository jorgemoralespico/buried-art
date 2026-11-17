from pathlib import Path
import pandas as pd

COLUMN = "Artist Display Name"

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "clean" / "MetObjects_clean.csv"
OUTPUT_PATH = ROOT / "data" / "processed" / "artists.csv"

ANONYMOUS_ALIASES = ["anonymous", "unknown", "unnamed", "unidentified"]
ANONYMOUS_VALUE = "Unknown"

def main():
    df = pd.read_csv(DATA_PATH, low_memory=False)
    
    artists = {}
    
    for artist in df[COLUMN].dropna().unique():
        if not isinstance(artist, str):
            continue
        if any(alias in artist.lower() for alias in ANONYMOUS_ALIASES):
            artists[ANONYMOUS_VALUE] = artists.get(ANONYMOUS_VALUE, 0) + 1
        else:
            for name in artist.split("|"):
                name = name.strip()
                if not name:
                    continue
                artists[name] = artists.get(name, 0) + 1
            
    artists = sorted(artists.items(), key=lambda x: x[1], reverse=True)
    
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        f.write("artist,count\n")
        for name, count in artists:
            f.write(f'"{name}",{count}\n')


if __name__ == "__main__":
    main()
