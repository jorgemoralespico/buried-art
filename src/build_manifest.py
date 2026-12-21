"""Write site/public/data/manifest.json summarizing the current Met snapshot and outputs.

Run from the repo root:
    python3 src/build_manifest.py
"""

from datetime import datetime, timezone
from pathlib import Path
import csv
import hashlib
import json

ROOT = Path(__file__).resolve().parent.parent
CLEAN = ROOT / "data" / "clean" / "MetObjects_clean.csv"
SITE_DATA = ROOT / "site" / "public" / "data"
MANIFEST = SITE_DATA / "manifest.json"


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    total = 0
    on_view = 0
    departments = set()
    with CLEAN.open(newline="", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            total += 1
            if row.get("on_view") == "True":
                on_view += 1
            dept = (row.get("Department") or "").strip()
            if dept:
                departments.add(dept)

    files = {}
    for p in sorted(SITE_DATA.iterdir()):
        if p.is_file() and p.name != "manifest.json":
            files[p.name] = {
                "bytes": p.stat().st_size,
                "sha256": sha256(p),
            }

    manifest = {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source_csv": str(CLEAN.relative_to(ROOT)),
        "total_objects": total,
        "on_view_objects": on_view,
        "on_view_share": round(on_view / total, 4) if total else 0.0,
        "department_count": len(departments),
        "files": files,
    }
    MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {MANIFEST.relative_to(ROOT)} ({total:,} objects, {on_view:,} on view, {len(files)} data files)")


if __name__ == "__main__":
    main()
