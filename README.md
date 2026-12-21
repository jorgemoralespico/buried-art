# Buried Art: What does the Met choose to display?

The Metropolitan Museum of Art holds far more objects than it can show at once. This project uses the Met's Open Access data to explore what is in the collection, what reaches the galleries, and how region, time, artist, material, and acquisition history shape what visitors see.

This repository is an ongoing continuation fork by Jorge Morales of [`mariiaonokhina/met-buried-art`](https://github.com/mariiaonokhina/met-buried-art) (original baseline preserved at tag `v1.0-class`, commit `31ea236`).

## Requirements

- Python 3 with the packages in `requirements.txt`
- Node.js 20.19+ or 22.12+ (for the website)

## Data

| Data | Source | Access | Where it goes |
|---|---|---|---|
| `MetObjects_raw.csv` (~325 MB, ~503,000 objects) | The Met's [Open Access CSV](https://github.com/metmuseum/openaccess) (`MetObjects.csv`) | Public domain (CC0). Too large for GitHub, so it is not committed. | Download and save as `data/raw/MetObjects_raw.csv` |
| `population.csv` | Our World in Data, [Population, 10,000 BCE to 2023](https://ourworldindata.org/grapher/population) | CC BY | Already included in `data/raw/` |
| Met Collection API | [metmuseum.github.io](https://metmuseum.github.io/) | Public, no key needed (max 80 req/s). | Used by the on-view check in `notebooks/Q1_Q4_Tables.ipynb`, `src/extract_colors.py`, `src/burdick_cards.py`, and `src/download_burdick_images.py`. |

The Met updates its Open Access file regularly, so a newer download will give slightly different counts.

## Running the website

No dataset download is needed to view the site:

```bash
cd site
npm ci
npm run dev
```

Open the local URL printed in the terminal. The site reads the committed tables in `site/public/data/`.

## Rebuilding the data

Every table the website reads lives in `site/public/data/` and is committed, so this step is only needed to reproduce them from the raw data. From the repo root:

```bash
pip install -r requirements.txt
bash run_pipeline.sh
```

`run_pipeline.sh` runs each step in order and stops at the first error:

1. `src/clean.py` fixes raw values using `aliases.json` and writes `data/clean/MetObjects_clean.csv`.
2. `src/derive.py` adds derived columns (on view, period, region, and more).
3. `notebooks/Q1_Q4_Tables.ipynb` builds the Q1–Q4 tables and checks gallery numbers against the Met API.
4. `src/aggregate_artists.py`, `src/q6_count_female.py`, `src/acquisitions.py`, and `src/highlights.py` build the remaining Python tables and copy outputs into `site/public/data/`.
5. `npm run data` (in `site/`) builds the JavaScript-prepared tables.

Intermediate files go to `data/clean/` and `data/processed/`, which are not committed.

| Website file (`site/public/data/`) | Made by |
|---|---|
| `q1_region_period.csv`, `q2_region_period_vs_population.csv`, `q3_on_view_region_period.csv`, `q4_paintings_color.csv` | `notebooks/Q1_Q4_Tables.ipynb` |
| `q5_artists.csv` | `src/aggregate_artists.py` |
| `q6_gender_by_period.csv` | `src/q6_count_female.py` |
| `q9_donors.csv`, `q9_methods.csv`, `q10_departments.csv`, `q10_egypt_origin.csv` | `src/acquisitions.py` |
| `highlights.csv` | `src/highlights.py` |
| `q7.csv`, `q8_medium.csv`, `q8_theme.csv` | `site/scripts/prepare-q7.js`, `prepare-q8.js` |
| `paintings_color.json` | `src/extract_colors.py` |
| `q9_burdick_cards.json` | `src/burdick_cards.py` |
| `q5_artists_credited.csv` | `site/scripts/prepare-q5.js` |
| `q11_acquisition.csv`, `q11_mma_seasons.csv` | `site/scripts/prepare-q11.js` |
| `q12_top_artists.csv`, `q12_top_donors.csv`, `q12_burdick_makers.csv`, `q12_burdick_on_view.csv`, `q12_donor_stats.json` | `site/scripts/prepare-q12.js` |
| `q12_burdick_examples.json` | `site/scripts/prepare-q12-examples.js` |

The Q4 color measurements are not rebuilt by `run_pipeline.sh` because doing so downloads ~1,900 painting images from the Met API. To rebuild them, run `python src/extract_colors.py` from the repo root (images are cached in `color/cache/`).

The Q9 Burdick example cards are not rebuilt by `run_pipeline.sh` either because `src/burdick_cards.py` queries the Met API for each card's image link. Run `python src/burdick_cards.py` from the repo root after cleaning the data.

## Repository layout

```
run_pipeline.sh           rebuilds website tables from raw data
aliases.json              raw values replaced by clean.py
requirements.txt          Python packages
netlify.toml              Netlify build configuration (site/)
site/                     multipage Vite + D3 website (pages/, src/, public/data/, scripts/, notes/)
src/                      Python cleaning, derivation, aggregation, and color-extraction scripts
notebooks/                Q1_Q4_Tables.ipynb
color/                    precomputed paintings_color.json and git-ignored API/image cache
data/
  raw/                    MetObjects_raw.csv (download) and population.csv
  sample/                 metobjects_small.csv (3,000-row test sample)
  clean/                  cleaned CSV (not committed)
  processed/              intermediate tables (not committed)
archive/                  historical snapshots, earlier notebooks, and reports
```

## Credits

Originally created by Jorge Morales, Brandon Kim, and Mariia Onokhina ([`mariiaonokhina/met-buried-art`](https://github.com/mariiaonokhina/met-buried-art)), and continued here by Jorge Morales with permission from Brandon and Mariia.

- **Shared:** Project ideation and question formulation.
- **Jorge Morales:** Q2, Q3, and Q4 visualizations and analysis; Q5 redesign; Rough.js styling; local data pipeline; Q9, Q10, and Highlights visualizations and analysis; Q7 Egyptian Art view; Q3 ribbon redesign; integrating Q11–Q14 tabs; overview introduction and grouped navigation; sourced context for Q1 and Q10; documentation.
- **Brandon Kim:** Q1, Q5, and Q6 visualizations and analysis; overall narrative and story outline; background research; Q11–Q14 visualizations, Q5 publishers view, and One Page Version.
- **Mariia Onokhina:** Q6, Q7, and Q8 visualizations and analysis; initial Q5 sketch; initial multipage website setup; repository organization; styling improvements; original Netlify hosting ([met-buried-art.netlify.app](https://met-buried-art.netlify.app/)).

## AI use

Generative AI tools (Claude and ChatGPT) were used to assist with data-processing scripts, visualization prototyping, and site styling; all code, analysis, and written conclusions were reviewed, tested, and edited by the authors.

## License

Code in this repository is licensed under the [MIT License](LICENSE). The Metropolitan Museum of Art Open Access dataset is public domain ([CC0](https://github.com/metmuseum/openaccess)), and `data/raw/population.csv` is from Our World in Data under CC BY.
