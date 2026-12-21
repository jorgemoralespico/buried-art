#!/usr/bin/env bash
# Rebuilds every table the website uses, from data/raw/ to Milestone5/public/data/.
# Run from the repo root:  bash run_pipeline.sh
set -euo pipefail   # stop at the first error

SITE=Milestone5/public/data

echo "1/5  Cleaning the raw CSV"
python src/clean.py

echo "2/5  Adding region, period and on-view columns"
python src/derive.py

echo "3/5  Q1-Q4 tables"
(cd notebooks && jupyter nbconvert --to notebook --execute --stdout Q1_Q4_Tables.ipynb > /dev/null)

echo "4/5  Q5, Q6, Q9, Q10 and Highlights tables, copied into the site"
python src/aggregate_artists.py
python src/q6_count_female.py
python src/acquisitions.py
python src/highlights.py
cp data/processed/q1_region_period.csv \
   data/processed/q2_region_period_vs_population.csv \
   data/processed/q3_on_view_region_period.csv \
   data/processed/q4_paintings_color.csv \
   data/processed/q5_artists.csv \
   data/processed/q9_donors.csv \
   data/processed/q9_methods.csv \
   data/processed/q10_departments.csv \
   data/processed/q10_egypt_origin.csv \
   data/processed/highlights.csv "$SITE"/
cp data/processed/gender_by_period.csv "$SITE"/q6_gender_by_period.csv
cp archive/Milestone2/color/paintings_color.json "$SITE"/

echo "5/5  Q7-Q8 tables"
(cd Milestone5 && npm run data)

echo "Done. Start the site with: cd Milestone5 && npm run dev"