#!/usr/bin/env python3
import argparse
import csv
import json
import sys
from pathlib import Path

"""

JSON config shape
{
    "aliases": {
    "Column Name": {
        "raw value": "canonical value"
    }
}
"""

INPUT_PATH = "metobjects_small.csv"
OUTPUT_PATH = "metobjects_small_clean.csv"
CONFIG_PATH = "aliases.json"


def load_config(config_path=CONFIG_PATH):
    with open(config_path, encoding="utf-8") as f:
        config = json.load(f)

    for column, mapping in config.items():
        if not isinstance(mapping, dict):
            raise ValueError(f"config must be an object of raw -> canonical values")
        config[column] = {str(raw).strip(): str(canonical) for raw, canonical in mapping.items()}

    print(f"Config loaded from {config_path}")
    return config


def dedupe_pipes(value):
    """'United States|United States' -> 'United States'"""
    parts = [p.strip() for p in value.split("|")]
    seen = []
    for p in parts:
        if p and p not in seen:
            seen.append(p)
    return "|".join(seen)


def clean(config, input_path=INPUT_PATH, output_path=OUTPUT_PATH, dedupe_columns=()):
    with (
        open(input_path, newline="", encoding="utf-8-sig") as src,
        open(output_path, "w", newline="", encoding="utf-8") as dst,
    ):
        reader = csv.DictReader(src)
        if not reader.fieldnames:
            raise ValueError(f"{input_path} has no header row")

        missing = [c for c in list(config) + list(dedupe_columns) if c not in reader.fieldnames]
        if missing:
            print("warning: columns not found in CSV (skipped): " + ", ".join(missing), file=sys.stderr)
        config = {c: m for c, m in config.items() if c in reader.fieldnames}
        dedupe_columns = [c for c in dedupe_columns if c in reader.fieldnames]

        writer = csv.DictWriter(dst, fieldnames=reader.fieldnames, lineterminator="\n")
        writer.writeheader()

        rows = 0
        replaced = {column: 0 for column in config}
        deduped = {column: 0 for column in dedupe_columns}
        for row in reader:
            rows += 1
            for column in dedupe_columns:
                value = row.get(column)
                if value and "|" in value:
                    new = dedupe_pipes(value)
                    if new != value:
                        row[column] = new
                        deduped[column] += 1
            for column, mapping in config.items():
                value = row.get(column)
                if value is None:
                    continue
                key = value.strip()
                if key in mapping:
                    row[column] = mapping[key]
                    replaced[column] += 1
            writer.writerow(row)

    print(f"Wrote {rows:,} rows to {output_path}")
    for column, n in deduped.items():
        print(f"  {column}: {n:,} repeated pipe values collapsed")
    for column, n in replaced.items():
        print(f"  {column}: {n:,} values replaced")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--input", default=INPUT_PATH)
    ap.add_argument("--output", default=OUTPUT_PATH)
    ap.add_argument("--config", default=CONFIG_PATH)
    ap.add_argument("--dedupe-pipes", nargs="*", default=[], metavar="COLUMN",
                    help="columns where repeated pipe-delimited entries are collapsed")
    args = ap.parse_args()
    clean(load_config(args.config), args.input, args.output, args.dedupe_pipes)


if __name__ == "__main__":
    main()
