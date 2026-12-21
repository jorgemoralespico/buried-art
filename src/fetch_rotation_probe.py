#!/usr/bin/env python3
"""
Lightweight Phase 2 rotation probe (zero external dependencies; stdlib only).

Fetches a small sample of historical MetObjects.csv snapshots (2020-2026) from
metmuseum/openaccess via GitHub API + Git LFS batch API, streams each CSV in
memory without saving 300 MB raw files, and writes compact on-view-only tables:
    data/rotation/probe/YYYY-MM-DD.csv   (Object ID, Gallery Number)
    data/rotation/probe/meta.csv         (date, sha, total_objects, on_view)

Run from repo root:
    python3 src/fetch_rotation_probe.py
"""
import csv
import io
import json
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "data" / "snapshots" / "probe"
REPO = "metmuseum/openaccess"
NON_GALLERY = {"watson library"}

# Target anchor dates for a minimal 6-snapshot probe (picks nearest available commit)
TARGET_DATES = [
    ("2020-06-01", "2020"),
    ("2021-06-01", "2021"),
    ("2022-06-01", "2022"),
    ("2023-06-01", "2023"),
    ("2026-10-15", "oct-2026"),
    ("2026-12-31", "latest-2026"),
]


def http_json(url, data=None, headers=None):
    hdrs = {"User-Agent": "buried-art-rotation-probe"}
    if headers:
        hdrs.update(headers)
    req = urllib.request.Request(url, data=data, headers=hdrs)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def list_commits_since_2020():
    commits = []
    for page in range(1, 6):
        url = (
            f"https://api.github.com/repos/{REPO}/commits"
            f"?path=MetObjects.csv&since=2020-01-01T00:00:00Z&per_page=100&page={page}"
        )
        batch = http_json(url, headers={"Accept": "application/vnd.github+json"})
        if not batch:
            break
        for c in batch:
            date = c["commit"]["committer"]["date"][:10]
            commits.append((date, c["sha"]))
        if len(batch) < 100:
            break
    commits.sort()
    return commits


def pick_probe_commits(commits):
    picked = []
    seen_shas = set()
    for target, label in TARGET_DATES:
        # Pick commit closest to target date (preferring same year when available)
        same_year = [c for c in commits if c[0][:4] == target[:4]]
        pool = same_year if same_year else commits
        best = min(pool, key=lambda c: abs(int(c[0].replace("-", "")) - int(target.replace("-", ""))))
        if best[1] not in seen_shas:
            seen_shas.add(best[1])
            picked.append((best[0], best[1], label))
    picked.sort()
    return picked


def resolve_download_url(sha):
    raw_url = f"https://raw.githubusercontent.com/{REPO}/{sha}/MetObjects.csv"
    req = urllib.request.Request(raw_url, headers={"User-Agent": "buried-art-rotation-probe"})
    with urllib.request.urlopen(req, timeout=30) as r:
        head = r.read(512).decode("utf-8", errors="replace")

    if not head.startswith("version https://git-lfs.github.com/spec/v1"):
        return raw_url

    oid, size = None, None
    for line in head.splitlines():
        if line.startswith("oid sha256:"):
            oid = line.split(":", 1)[1].strip()
        elif line.startswith("size "):
            size = int(line.split(" ", 1)[1].strip())

    payload = json.dumps({
        "operation": "download",
        "transfers": ["basic"],
        "objects": [{"oid": oid, "size": size}],
    }).encode("utf-8")

    resp = http_json(
        f"https://github.com/{REPO}.git/info/lfs/objects/batch",
        data=payload,
        headers={
            "Accept": "application/vnd.git-lfs+json",
            "Content-Type": "application/vnd.git-lfs+json",
        },
    )
    return resp["objects"][0]["actions"]["download"]["href"]


def extract_snapshot(date, sha, out_path):
    url = resolve_download_url(sha)
    req = urllib.request.Request(url, headers={"User-Agent": "buried-art-rotation-probe"})
    total = 0
    on_view = 0
    has_gallery = False

    with urllib.request.urlopen(req, timeout=180) as r, open(out_path, "w", newline="", encoding="utf-8") as dst:
        text_stream = io.TextIOWrapper(r, encoding="utf-8-sig", errors="replace", newline="")
        reader = csv.DictReader(text_stream)
        fields = reader.fieldnames or []
        has_gallery = "Gallery Number" in fields
        writer = csv.writer(dst, lineterminator="\n")
        writer.writerow(["Object ID", "Gallery Number"])
        if not has_gallery:
            return total, on_view, False

        for row in reader:
            total += 1
            gal = (row.get("Gallery Number") or "").replace("|", "").strip()
            if gal and gal.lower() not in NON_GALLERY:
                on_view += 1
                writer.writerow([row.get("Object ID", "").strip(), gal])

    return total, on_view, has_gallery


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Listing commits on {REPO}/MetObjects.csv since 2020...")
    commits = list_commits_since_2020()
    print(f"Found {len(commits)} commits since 2020.")
    picked = pick_probe_commits(commits)
    print("Selected probe snapshots:")
    for date, sha, label in picked:
        print(f"  {date}  {sha[:8]}  ({label})")

    meta_rows = []
    for date, sha, label in picked:
        out_path = OUT_DIR / f"{date}.csv"
        if out_path.exists() and out_path.stat().st_size > 1000:
            with open(out_path, encoding="utf-8") as f:
                ov = sum(1 for _ in f) - 1
            print(f"[cached] {date}: {ov:,} on view -> {out_path.relative_to(ROOT)}")
            meta_rows.append((date, sha, "", ov, True))
            continue

        print(f"Streaming {date} ({sha[:8]})...", flush=True)
        total, ov, has_gal = extract_snapshot(date, sha, out_path)
        print(f"  -> {total:,} total objects, {ov:,} on view (has_gallery={has_gal})")
        meta_rows.append((date, sha, total, ov, has_gal))

    meta_path = OUT_DIR / "meta.csv"
    with open(meta_path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["date", "sha", "total_objects", "on_view", "has_gallery"])
        w.writerows(meta_rows)

    print(f"\nDone! Wrote probe snapshots and {meta_path.relative_to(ROOT)}.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)
