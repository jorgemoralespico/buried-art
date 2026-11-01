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

def load_config():
    with open(CONFIG_PATH, encoding="utf-8") as f:
        config = json.load(f)

    for column, mapping in config.items():
        if not isinstance(mapping, dict):
            raise ValueError(f"config must be an object of raw -> canonical values")
        config[column] = {str(raw): str(canonical) for raw, canonical in mapping.items()}

    print("Config loaded from {CONFIG_PATH}")

    return config


def clean(config=None):
    if config is None:
        config = load_config()

    with (
        open(INPUT_PATH, newline="", encoding="utf-8-sig") as src,
        open(OUTPUT_PATH, "w", newline="", encoding="utf-8") as dst,
    ):
        reader = csv.DictReader(src)
        if not reader.fieldnames:
            raise ValueError(f"{INPUT_PATH} has no header row")

        missing = [column for column in config if column not in reader.fieldnames]
        if missing:
            print(
                "warning: columns in config not found in CSV: " + ", ".join(missing),
                file=sys.stderr,
            )

        writer = csv.DictWriter(dst, fieldnames=reader.fieldnames, lineterminator="\n")
        writer.writeheader()

        rows = 0
        replaced = {column: 0 for column in config}
        for row in reader:
            rows += 1
            for column, mapping in config.items():
                clean_value = row[column].strip()
                if column not in row or clean_value is None:
                    continue
                if clean_value in mapping:
                    row[column] = mapping[clean_value]
            writer.writerow(row)

def main():
    config = load_config()
    clean(config)

if __name__ == "__main__":
    main()
