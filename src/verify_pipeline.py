"""Verify byte-for-byte parity of site/public/data/ against manifest.json.

Run from the repo root:
    python3 src/verify_pipeline.py
Exits non-zero if any tracked file is missing, modified, or unexpected.
"""

from pathlib import Path
import hashlib
import json
import sys

ROOT = Path(__file__).resolve().parent.parent
SITE_DATA = ROOT / "site" / "public" / "data"
MANIFEST = SITE_DATA / "manifest.json"


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    if not MANIFEST.exists():
        print(f"Missing {MANIFEST.relative_to(ROOT)}; run python3 src/build_manifest.py first.", file=sys.stderr)
        return 1

    expected = json.loads(MANIFEST.read_text(encoding="utf-8"))["files"]
    actual = {p.name: p for p in sorted(SITE_DATA.iterdir()) if p.is_file() and p.name != "manifest.json"}

    errors = []
    for name, meta in expected.items():
        if name not in actual:
            errors.append(f"MISSING: {name}")
            continue
        digest = sha256(actual[name])
        if digest != meta["sha256"]:
            errors.append(f"CHANGED: {name} (expected {meta['sha256'][:12]}, got {digest[:12]})")

    for name in actual:
        if name not in expected:
            errors.append(f"UNTRACKED: {name}")

    if errors:
        print("Pipeline regression check FAILED:")
        for e in errors:
            print(" ", e)
        return 1

    print(f"OK: all {len(expected)} files in site/public/data/ match manifest.json byte-for-byte.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
