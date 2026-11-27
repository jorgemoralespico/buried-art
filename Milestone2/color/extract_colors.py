"""
Color pipeline for the Met European Paintings comparison.

For every public-domain European painting:
  1. fetch its record from the Met Collection API (image URL + current gallery number)
  2. download the small image (cached, so reruns are fast)
  3. compute its dominant color, a 5-color palette, lightness, chroma and colorfulness
  4. write one JSON file the D3 page loads

Usage (from the repo root):
    python Milestone2/color/extract_colors.py                  # data/clean (or data/raw) CSV -> color/paintings_color.json
    python Milestone2/color/extract_colors.py --limit 50         # quick test run
    python Milestone2/color/extract_colors.py --delay 1          # gentler on the API
    python Milestone2/color/extract_colors.py --cached-only      # rebuild the JSON from the cache, offline
    python Milestone2/color/extract_colors.py --csv path/to/MetObjects.csv --out other.json

Images and API records are cached in color/cache/ (git-ignored), so reruns are fast
and an interrupted run picks up where it stopped.

Requires: pandas numpy pillow scikit-image scikit-learn requests tqdm
"""
import argparse
import json
import pathlib
import sys
import time

import numpy as np
import pandas as pd
import requests
from PIL import Image
from scipy import ndimage
from skimage.color import lab2rgb, rgb2lab
from sklearn.cluster import KMeans

try:
    from tqdm import tqdm
except ImportError:
    sys.exit("This script needs tqdm for its progress bar. Install it with:  pip install tqdm")

API = "https://collectionapi.metmuseum.org/public/collection/v1/objects/{}"
HERE = pathlib.Path(__file__).resolve().parent      # color/
ROOT = HERE.parent.parent # repo root
CACHE = ROOT / "color" / "cache"  
DEFAULT_OUT = HERE / "paintings_color.json"        # color_compare.html loads this file


def default_csv():
    """Prefer the cleaned CSV from clean.py; fall back to the raw download."""
    for p in (ROOT / "data" / "clean" / "MetObjects_clean.csv", ROOT / "data" / "raw" / "MetObjects_raw.csv"):
        if p.exists():
            return p
    sys.exit("No MetObjects CSV found in data/clean/ or data/raw/. Pass one with --csv.")
SESSION = requests.Session()
SESSION.headers["User-Agent"] = "NYU InfoVis class project (met-color)"
DELAY = 0.5  # seconds between requests; raise with --delay if you still get throttled

BAR = None                          # the progress bar, created in main()
COUNTS = {"ok": 0, "skipped": 0}    # shown next to the bar


def status(msg):
    """Show what the script is doing right now, next to the progress bar."""
    if BAR is not None:
        BAR.set_postfix_str(f"{COUNTS['ok']} ok · {COUNTS['skipped']} skipped · {msg}", refresh=True)


class Blocked(Exception):
    """The Met's servers are refusing requests (403/429) even after backing off."""


def polite_get(url, timeout=30):
    """GET with a pause before every request, and a long backoff when throttled."""
    wait = 60
    for attempt in range(4):
        time.sleep(DELAY)
        r = SESSION.get(url, timeout=timeout)
        if r.status_code not in (403, 429):
            r.raise_for_status()  # other errors (e.g. 404) skip just this painting
            return r
        if attempt < 3:
            for left in range(wait, 0, -1):  # live countdown next to the bar
                status(f"throttled ({r.status_code}), retry {attempt + 1}/3 in {left}s")
                time.sleep(1)
            wait *= 2
    raise Blocked(f"still {r.status_code} after backing off")


# ---------------------------------------------------------------- 1. select works
def select_paintings(csv_path):
    df = pd.read_csv(csv_path, dtype=str, low_memory=False, encoding="utf-8-sig")
    keep = (df["Department"] == "European Paintings") & (df["Is Public Domain"] == "True")
    cols = ["Object ID", "Title", "Artist Display Name", "Object Begin Date",
            "Object End Date", "AccessionYear", "Is Highlight", "Gallery Number",
            "Object Name", "Classification"]
    return df.loc[keep, cols].reset_index(drop=True)


# ---------------------------------------------------------------- 2. fetch (cached)
def fetch_json(object_id):
    path = CACHE / "json" / f"{object_id}.json"
    if path.exists():
        status("record (cached)")
        return json.loads(path.read_text())
    status("fetching record")
    r = polite_get(API.format(object_id))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(r.text)
    return r.json()


def fetch_image(object_id, url):
    path = CACHE / "img" / f"{object_id}.jpg"
    if path.exists():
        status("image (cached)")
    else:
        status("downloading image")
        r = polite_get(url, timeout=60)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(r.content)
    return Image.open(path)


# ---------------------------------------------------------------- 3. color metrics
def foreground_pixels(img, size=160, crop=0.8):
    """Return the artwork's pixels as an (N, 3) array in 0..1, plus the share of the
    photo that was studio backdrop.

    Small objects such as portrait miniatures are photographed on a plain white or
    gray backdrop that can fill most of the image. We detect it as a light, neutral,
    uniform color running all the way around the edges, flood-fill it inward from
    the border, and drop it. Paintings photographed edge-to-edge have no such border,
    so for them we fall back to a center crop that trims the frame.
    """
    img = img.convert("RGB")
    img.thumbnail((size, size))
    rgb = np.asarray(img, dtype=np.float64) / 255.0
    lab = rgb2lab(rgb)
    h, w = lab.shape[:2]
    b = max(2, int(min(h, w) * 0.03))  # border strip width
    border = np.concatenate([lab[:b].reshape(-1, 3), lab[-b:].reshape(-1, 3),
                             lab[:, :b].reshape(-1, 3), lab[:, -b:].reshape(-1, 3)])
    ref = np.median(border, axis=0)
    spread = np.percentile(np.linalg.norm(border - ref, axis=1), 90)
    is_backdrop = spread < 6 and np.hypot(ref[1], ref[2]) < 8 and ref[0] > 50

    if is_backdrop:
        close = np.linalg.norm(lab - ref, axis=2) < 12          # pixels near backdrop color
        labels, _ = ndimage.label(close)
        edge_ids = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
        bg = np.isin(labels, edge_ids[edge_ids > 0])            # only regions touching the edge
        if bg.mean() < 0.95 and (~bg).sum() > 200:              # sanity check: object left over
            return rgb[~bg], round(float(bg.mean()), 3)

    dy, dx = int(h * (1 - crop) / 2), int(w * (1 - crop) / 2)
    return rgb[dy:h - dy, dx:w - dx].reshape(-1, 3), 0.0


def lab_to_hex(lab):
    rgb = np.clip(lab2rgb(np.asarray(lab, dtype=np.float64).reshape(1, 1, 3)), 0, 1)
    return "#{:02x}{:02x}{:02x}".format(*(np.round(rgb.ravel() * 255).astype(int)))


def colorfulness(rgb):
    """Hasler & Suesstrunk (2003) colorfulness metric on 0-255 RGB pixels."""
    r, g, b = (rgb * 255).reshape(-1, 3).T
    rg, yb = r - g, 0.5 * (r + g) - b
    return float(np.hypot(rg.std(), yb.std()) + 0.3 * np.hypot(rg.mean(), yb.mean()))


def color_metrics(rgb, k=5):
    """rgb: (N, 3) array of pixels in 0..1."""
    lab = rgb2lab(rgb.reshape(-1, 1, 3)).reshape(-1, 3)  # cluster in LAB so distances match perception
    km = KMeans(n_clusters=k, n_init=4, random_state=0).fit(lab)
    counts = np.bincount(km.labels_, minlength=k)
    order = counts.argsort()[::-1]
    return {
        "hex": lab_to_hex(km.cluster_centers_[order[0]]),
        "palette": [{"hex": lab_to_hex(km.cluster_centers_[i]),
                     "share": round(float(counts[i] / counts.sum()), 3)} for i in order],
        "lightness": round(float(lab[:, 0].mean()), 1),                      # L*, 0-100
        "chroma": round(float(np.hypot(lab[:, 1], lab[:, 2]).mean()), 1),     # avg saturation
        "colorfulness": round(colorfulness(rgb), 1),
    }


# ---------------------------------------------------------------- 4. assemble
def clean(v):
    """Make a value valid JSON: NaN/inf (e.g. a blank CSV cell) becomes null."""
    if isinstance(v, dict):
        return {k: clean(x) for k, x in v.items()}
    if isinstance(v, list):
        return [clean(x) for x in v]
    if isinstance(v, float) and not np.isfinite(v):
        return None
    if v is pd.NA or v is pd.NaT:
        return None
    return v


def to_int(v):
    try:
        return int(float(str(v)[:4] if "-" in str(v)[1:] else v))
    except (TypeError, ValueError):
        return None


def process(w):
    """Fetch, measure and describe one painting. Raises on anything that should skip it."""
    oid = w["Object ID"]
    rec = fetch_json(oid)
    url = rec.get("primaryImageSmall")
    if not url:
        raise ValueError("no image")
    img = fetch_image(oid, url)
    status("measuring colors")
    pixels, bg_share = foreground_pixels(img)
    metrics = color_metrics(pixels)

    begin, end = to_int(w["Object Begin Date"]), to_int(w["Object End Date"])
    gallery = (rec.get("GalleryNumber") or "").strip()  # API value is fresher than the CSV
    return {
        "id": int(oid),
        "title": w["Title"],
        "artist": w["Artist Display Name"],
        "date_mid": (begin + end) / 2 if begin is not None and end is not None else None,
        "accession_year": to_int(w["AccessionYear"]),
        "on_view": bool(gallery),
        "gallery": gallery or None,
        "highlight": w["Is Highlight"] == "True",
        "object_name": w["Object Name"],
        "classification": w["Classification"],
        "bg_share": bg_share,  # share of the photo removed as studio backdrop
        "img": url,
        **metrics,
    }


def main():
    global BAR, DELAY
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", type=pathlib.Path, default=None,
                    help="MetObjects CSV (default: data/clean/MetObjects_clean.csv, else data/raw/MetObjects.csv)")
    ap.add_argument("--out", type=pathlib.Path, default=DEFAULT_OUT,
                    help="output JSON (default: color/paintings_color.json)")
    ap.add_argument("--limit", type=int, default=None)
    ap.add_argument("--delay", type=float, default=DELAY, help="seconds between requests")
    ap.add_argument("--cached-only", action="store_true",
                    help="build the JSON from what's already downloaded; no network requests")
    args = ap.parse_args()
    DELAY = args.delay

    csv_path = args.csv or default_csv()
    print(f"Reading {csv_path} ...")
    works = select_paintings(csv_path)
    if args.cached_only:
        have = lambda oid: ((CACHE / "json" / f"{oid}.json").exists()
                            and (CACHE / "img" / f"{oid}.jpg").exists())
        works = works[works["Object ID"].map(have)].reset_index(drop=True)
        print(f"Using {len(works):,} paintings already in color/cache/ (no downloads)")
    if args.limit:
        works = works.head(args.limit)

    out, failed, blocked, done = [], [], False, 0
    BAR = tqdm(total=len(works), desc="Paintings", unit="painting", dynamic_ncols=True)
    for _, w in works.iterrows():
        COUNTS.update(ok=len(out), skipped=len(failed))
        try:
            out.append(process(w))
        except Blocked:
            blocked = True  # stop instead of hammering a server that's refusing us
            break
        except Exception as e:  # keep going; report at the end
            failed.append((w["Object ID"], str(e)[:80]))
        done += 1
        BAR.update(1)
    COUNTS.update(ok=len(out), skipped=len(failed))
    status("blocked, stopped" if blocked else "done")
    BAR.close()

    # allow_nan=False guarantees strict JSON that browsers can parse
    args.out.write_text(json.dumps(clean(out), allow_nan=False))
    print(f"Wrote {len(out):,} paintings to {args.out}; {len(failed)} skipped")
    for oid, why in failed[:10]:
        print("  skipped", oid, why)
    if blocked:
        print(f"\nStopped after {done:,}/{len(works):,} paintings: the Met is refusing requests.\n"
              "Everything so far is cached. Wait 30-60 minutes, then rerun the same command\n"
              "(optionally with --delay 1.5); it will skip ahead to where it stopped.")


if __name__ == "__main__":
    main()
