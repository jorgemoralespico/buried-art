# Buried Art: What does the Met choose to display?

Final project for NYU CS-GY 6313 (Information Visualization), Fall 2026, by Team 4: Jorge Morales, Brandon Kim and Mariia Onokhina.

The Metropolitan Museum of Art holds far more objects than it can show at once. This project uses the Met's Open Access data to explore what is in the collection, what reaches the galleries, and how region, time, artist, material and subject shape what visitors see.

## Requirements

- Python 3 with the packages in `requirements.txt`
- Node.js 20.19+ or 22.12+ (for the website)

## Data

| File | Source | Where it goes |
|---|---|---|
| `MetObjects_raw.csv` (~325 MB, 502,913 objects) | The Met Open Access CSV, our copy downloaded November 2026: [Google Drive folder](https://drive.google.com/drive/folders/1aOx02l4NyH0qeYMKguOWbP4XZtki5pGU) | Download into `data/raw/` (too large for GitHub) |
| `population.csv` | Our World in Data, [Population, 10,000 BCE to 2023](https://ourworldindata.org/grapher/population) (CC BY) | Already included in `data/raw/` |

The Met updates its Open Access file regularly, so a newer download will give slightly different counts.

## Running the website

No dataset download is needed to view the site:

```
cd Milestone5
npm ci
npm run dev
```

Open the local URL printed in the terminal. The site reads the committed tables in `Milestone5/public/data/`. To rebuild those tables from the raw data first, see the next section.

## Rebuilding all of the data

Every table the website reads lives in `Milestone5/public/data/` and is committed, so this step is only needed to reproduce them from the raw data. From the repo root:

```
pip install -r requirements.txt
bash run_pipeline.sh
```

`run_pipeline.sh` runs each step in order and stops at the first error:

1. `src/clean.py` fixes raw values using `aliases.json` and writes `data/clean/MetObjects_clean.csv`.
2. `src/derive.py` adds the derived columns (on view, period, region and more) to that file.
3. `notebooks/Q1_Q4_Tables.ipynb` builds the Q1 to Q4 tables. It also checks gallery numbers against the Met API, so it needs an internet connection and takes a few minutes.
4. `src/aggregate_artists.py`, `src/q6_count_female.py`, `src/acquisitions.py` and `src/highlights.py` build the Q5, Q6, Q9, Q10 and Highlights tables, and the results are copied into the website. `src/acquisitions.py` also prints the share of Q1's Unassigned objects that are Burdick's trading cards, which the Q1 analysis quotes.
5. `npm run data` (in `Milestone5/`) builds the Q7 and Q8 tables.

Intermediate files go to `data/clean/` and `data/processed/`, which are not committed.

| Website file (`Milestone5/public/data/`) | Made by |
|---|---|
| `q1_region_period.csv`, `q2_region_period_vs_population.csv`, `q3_on_view_region_period.csv`, `q4_paintings_color.csv` | `notebooks/Q1_Q4_Tables.ipynb` |
| `q5_artists.csv` | `src/aggregate_artists.py` |
| `q6_gender_by_period.csv` | `src/q6_count_female.py` |
| `q9_donors.csv`, `q9_methods.csv`, `q10_departments.csv`, `q10_egypt_origin.csv` | `src/acquisitions.py` |
| `highlights.csv` | `src/highlights.py` |
| `q7.csv`, `q8_medium.csv`, `q8_theme.csv` | `Milestone5/scripts/prepare-q7.js`, `prepare-q8.js` |
| `paintings_color.json` | `Milestone2/color/extract_colors.py` |
| `q9_burdick_cards.json` | `src/burdick_cards.py` |

The Q4 color measurements are not rebuilt by `run_pipeline.sh`, because doing so downloads about 1,900 painting images from the Met API. To rebuild them, run `python Milestone2/color/extract_colors.py` from the repo root. Images are cached in `color/cache/`, so later runs are fast.

The example cards under the Q9 chart are not rebuilt by `run_pipeline.sh` either, because `src/burdick_cards.py` asks the Met API for each card's image link. To rebuild them, run `python src/burdick_cards.py` from the repo root after cleaning the data. The page only links to the Met's images; none are stored in the repo.


## Changes since Milestone #3:

Styling pass
  - Defined a shared color palette for all charts
  - Incorporated the Rough.js javascript library to add a hand-drawn look to the charts

Q5 Redesign
  - Changed the design of the chart from a bar chart to a treemap to be able to visualize more information and get a better understanding of the data
    
Running the Project locally
  - Changed sharing permissions of the data so that it is accessible to anyone with a NYU address and added a way to run the project locally without the raw data, which can't be committed due to its size. Updated README with the instructions.
    
Overview Edits
  - Added a clarification of what objects we consider to be “on view” in the project

## Repository layout

```
run_pipeline.sh         rebuilds every website table from the raw data
aliases.json            raw values that clean.py replaces
requirements.txt        Python packages
metobjects_small.csv    3,000-row sample for testing
data/
  raw/                  MetObjects_raw.csv (download) and population.csv
  clean/                cleaned CSV (not committed)
  processed/            intermediate tables (not committed)
src/
  clean.py              cleans raw values
  derive.py             adds on view, period, region and other derived columns
  regions.py            maps countries, cultures and nationalities to regions
  aggregate_artists.py  Q5 table
  q6_count_female.py    Q6 table
  acquisitions.py       Q9 and Q10 tables (donors, acquisition methods, departments, Egyptian excavations)
  burdick_cards.py      Q9 example cards: image links from the Met API (needs internet)
  highlights.py         Highlights table: highlight objects by department
notebooks/
  Q1_Q4_Tables.ipynb    Q1 to Q4 tables, with the region and on-view checks
  questions5_8.ipynb    Milestone 2 exploration of Q5 to Q8 (not part of the pipeline)
Milestone2/             Milestone 2 submission; color/ holds the Q4 color pipeline
Milestone3/             Milestone 3 submission (kept as submitted)
Milestone4/             Milestone 4 submission (kept as submitted)
Milestone5/             current website: pages/, src/ (one chart file per question), public/data/, scripts/
```

## AI use

We used generative AI (Claude and ChatGPT) during this project for troubleshooting and implementation of certain data processing tasks, including region derivation, color extraction, and gender parsing. Any code written by AI was reviewed, tested, and implemented by a member of the team. Project ideation, analysis decisions, sketches, and written conclusions were not generated by AI.

- Claude was used to help create the region derivation and cleaning code (`src/derive.py`, `src/regions.py`, and fixes to `src/clean.py`) and the painting color pipeline (`Milestone2/color/extract_colors.py`).
- ChatGPT was used to assist with sketching and debugging visualization code in Python for Q5-Q8, accounting for approximately 15% of the code. It helped us prototype data transformations and give more focus to semantic meaning and design. We then selected the final visualizations for Milestone 2 and wrote the initial analysis.
- ChatGPT generated about 40% of the initial JavaScript code for Q7 and Q8 (`prepare-q7.js` and `prepare-q8.js`), which process the full dataset locally, organize the objects into categories, and generate smaller CSV files for the D3 charts so the website does not load the full dataset directly in the browser. Most of the JavaScript was a direct translation of Python code written earlier, so ChatGPT was used to quickly draft code for later customization. All generated lines were manually revised.
- ChatGPT generated approximately 20% of the initial code for the multipage website after all of the charts had been completed for Milestone 3. ChatGPT helped us structure the website and insert the visualizations, allowing us to focus more on the charts. The team reviewed and revised the generated code and integrated the analysis and AI Usage Disclosure. The site is still being modified and styled to reflect the art theme.
- ChatGPT was used to debug charts that stopped appearing after they were moved into the `Milestone3` folder. ChatGPT identified a path mismatch, and a team member fixed and tested the paths.
- Claude was used to mock up different styling options and troubleshoot the implementation of [Rough.js](https://roughjs.com/) when it was not rendering properly.
- Claude was used when putting together the `story.md` outline to write and run quick exploratory queries. These were brief checks like "# of acquisitions with MMA excavation" or "% of Burdick acquisitions on display". These were high-level checks used to scan for characters and stories and find interesting candidates, before we write more robust and detailed scripts and visualizations to dive deeper into these stories.
