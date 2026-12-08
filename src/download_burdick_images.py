"""Download images for Jefferson R. Burdick collection objects via the Met API.

Burdick objects are found in the local cleaned CSV (any Credit Line mentioning
"Burdick", same rule as final/scripts/prepare-q10.js). Each Object ID is then
looked up at the Met Collection API, and its primaryImageSmall (or primaryImage)
is downloaded. The API only returns image URLs for public-domain objects.

Usage:
    python src/download_burdick_images.py              # 5 objects (test)
    python src/download_burdick_images.py --limit 50
    python src/download_burdick_images.py --limit 0    # all
    python src/download_burdick_images.py --full-size  # full-res instead of small
"""

import argparse
import csv
import json
import random
import re
import sys
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "data" / "clean" / "MetObjects_clean.csv"
OUT_DIR = ROOT / "data" / "images" / "burdick"
API = "https://collectionapi.metmuseum.org/public/collection/v1/objects/{}"
# The Met asks for at most 80 requests/second; stay well under that.
DELAY = 0.1

csv.field_size_limit(sys.maxsize)


TOP_MAKERS = 7  # matches final/scripts/prepare-q10.js


def burdick_rows():
    """All Burdick rows as (object_id, maker, is_public_domain).

    maker uses the `artist` column, like prepare-q10.js does."""
    rows = []
    with CSV_PATH.open(newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if "burdick" not in (row.get("Credit Line") or "").lower():
                continue
            maker = (row.get("artist") or "").strip() or "No maker recorded"
            pd_ = row.get("Is Public Domain", "").lower() == "true"
            rows.append((int(row["Object ID"]), maker, pd_))
    return rows


def burdick_ids(public_domain_only=True):
    return [oid for oid, _, pd_ in burdick_rows() if pd_ or not public_domain_only]


def per_maker_sample(n, public_domain_only=True):
    """n random IDs from each of the top makers, "Other makers", and "No maker recorded".
    Returns {group: [ids]}."""
    rows = burdick_rows()
    counts = {}
    for _, maker, _ in rows:
        counts[maker] = counts.get(maker, 0) + 1
    top = [m for m, _ in sorted(((m, c) for m, c in counts.items()
                                 if m != "No maker recorded"), key=lambda x: -x[1])][:TOP_MAKERS]
    groups = {m: [] for m in top + ["Other makers", "No maker recorded"]}
    for oid, maker, pd_ in rows:
        if public_domain_only and not pd_:
            continue
        g = maker if maker in groups else "Other makers"
        groups[g].append(oid)
    other_total = sum(c for m, c in counts.items() if m not in groups)
    for g in groups:
        total = other_total if g == "Other makers" else counts[g]
        print(f"  {g}: {total} objects, {len(groups[g])} public domain")
    return {g: random.sample(ids, min(n, len(ids))) for g, ids in groups.items()}


def slug(text):
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def fetch(session, url, **kwargs):
    for attempt in range(4):
        r = session.get(url, timeout=30, **kwargs)
        if r.status_code in (403, 429, 500, 502, 503):
            time.sleep(2 ** attempt)
            continue
        return r
    return r


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--limit", type=int, default=5, help="0 = all")
    p.add_argument("--random", action="store_true", help="sample instead of first N")
    p.add_argument("--full-size", action="store_true")
    p.add_argument("--include-non-pd", action="store_true",
                   help="also try non-public-domain objects (usually no image)")
    p.add_argument("--per-maker", type=int, metavar="N",
                   help="N random objects from each maker group, saved in subfolders")
    p.add_argument("--ids", type=int, nargs="+", help="specific Object IDs to download")
    p.add_argument("--out", help="subfolder of data/images/burdick to save into")
    args = p.parse_args()

    jobs = []  # (subfolder, [ids])
    if args.ids:
        jobs.append((args.out or "", args.ids))
    if args.per_maker:
        print("Maker groups:")
        for group, ids in per_maker_sample(args.per_maker, not args.include_non_pd).items():
            jobs.append((slug(group), ids))
    if not jobs:
        ids = burdick_ids(public_domain_only=not args.include_non_pd)
        print(f"{len(ids)} Burdick objects found in CSV")
        if args.random:
            random.shuffle(ids)
        if args.limit:
            ids = ids[: args.limit]
        jobs.append((args.out or "", ids))

    for sub, ids in jobs:
        if sub:
            print(f"\n== {sub} ==")
        download(ids, OUT_DIR / sub, args.full_size)


def record(oid, obj, file, url):
    return {
        "objectID": oid,
        "file": file,
        "title": obj.get("title"),
        "objectName": obj.get("objectName"),
        "artist": obj.get("artistDisplayName"),
        "date": obj.get("objectDate"),
        "creditLine": obj.get("creditLine"),
        "imageUrl": url,
        "objectURL": obj.get("objectURL"),
        "isPublicDomain": obj.get("isPublicDomain"),
    }


def download(ids, out_dir, full_size):
    out_dir.mkdir(parents=True, exist_ok=True)
    meta_path = out_dir / "metadata.jsonl"
    session = requests.Session()
    session.headers["User-Agent"] = "met-buried-art-student-project/1.0"

    ok = skipped = failed = 0
    with meta_path.open("a", encoding="utf-8") as meta:
        for oid in ids:
            existing = list(out_dir.glob(f"{oid}.*"))
            if existing:
                print(f"[{oid}] already downloaded, skipping")
                skipped += 1
                continue

            r = fetch(session, API.format(oid))
            time.sleep(DELAY)
            if r.status_code != 200:
                print(f"[{oid}] API error {r.status_code}")
                failed += 1
                continue
            obj = r.json()
            url = obj.get("primaryImage") if full_size else (
                obj.get("primaryImageSmall") or obj.get("primaryImage"))
            if not url:
                print(f"[{oid}] no image ({obj.get('title')!r}), metadata only")
                meta.write(json.dumps(record(oid, obj, None, None)) + "\n")
                skipped += 1
                continue

            img = fetch(session, url)
            time.sleep(DELAY)
            if img.status_code != 200:
                print(f"[{oid}] image download error {img.status_code}")
                failed += 1
                continue
            ext = Path(url.split("?")[0]).suffix or ".jpg"
            path = out_dir / f"{oid}{ext}"
            path.write_bytes(img.content)

            meta.write(json.dumps(record(oid, obj, path.name, url)) + "\n")
            print(f"[{oid}] saved {path.name} ({len(img.content)//1024} KB) - {obj.get('title')}")
            ok += 1

    print(f"\nDone: {ok} downloaded, {skipped} skipped, {failed} failed -> {out_dir}")


if __name__ == "__main__":
    main()
