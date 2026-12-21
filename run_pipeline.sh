#!/usr/bin/env bash
# Rebuilds every table the website uses, from data/raw/ to site/public/data/.
# Run from the repo root:  bash run_pipeline.sh
set -euo pipefail   # stop at the first error

SITE=site/public/data
CLEAN=data/clean/MetObjects_clean.csv

echo "1/6  Cleaning the raw CSV"
python3 src/clean.py

echo "2/6  Adding region, period and on-view columns"
python3 src/derive.py

echo "3/6  Q1-Q4 tables"
python3 src/q1_q4_tables.py

echo "4/6  Q5, Q6, Q9, Q10 and Highlights tables, copied into the site"
python3 src/aggregate_artists.py
python3 src/q6_count_female.py
python3 src/acquisitions.py
python3 src/highlights.py
python3 src/collecting_eras.py
cp data/processed/q1_region_period.csv \
   data/processed/q2_region_period_vs_population.csv \
   data/processed/q3_on_view_region_period.csv \
   data/processed/q4_paintings_color.csv \
   data/processed/q5_artists.csv \
   data/processed/q9_donors.csv \
   data/processed/q9_methods.csv \
   data/processed/q10_departments.csv \
   data/processed/q10_egypt_origin.csv \
   data/processed/highlights.csv \
   data/processed/collecting_eras.csv \
   data/processed/collecting_eras_departments.csv "$SITE"/
if [ -f data/snapshots/probe/meta.csv ]; then
  python3 src/rotation.py
  cp data/processed/rotation_departments.csv "$SITE"/
fi
cp data/processed/gender_by_period.csv "$SITE"/q6_gender_by_period.csv
cp color/paintings_color.json "$SITE"/

echo "5/6  Q5 (credited), Q7, Q8, Q11, Q12 tables"
(cd site && npm run data)

echo "6/6  Updating manifest.json"
python3 src/build_manifest.py

echo "Done. Start the site with: cd site && npm run dev"
