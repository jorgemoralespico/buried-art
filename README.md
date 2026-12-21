# Buried Art: What does the Met choose to display?

Personal continuation fork of the NYU CS-GY 6313 (Information Visualization, Fall 2026) final project by Team 4: Jorge Morales, Brandon Kim, and Mariia Onokhina.

The original class repository is [`mariiaonokhina/met-buried-art`](https://github.com/mariiaonokhina/met-buried-art), and the graded class submission is preserved in this fork at tag `v1.0-class` (commit `31ea236`).

The Metropolitan Museum of Art holds far more objects than it can show at once. This project uses the Met's Open Access data to explore what is in the collection, what reaches the galleries, and how region, time, artist, material and subject shape what visitors see.

**Class submission live site:** https://met-buried-art.netlify.app/

## Requirements

- Python 3 with the packages in `requirements.txt`
- Node.js 20.19+ or 22.12+ (for the website)

## Data

| Data | Source | Access | Where it goes |
|---|---|---|---|
| `MetObjects_raw.csv` (~325 MB, 502,913 objects) | The Met's [Open Access CSV](https://github.com/metmuseum/openaccess). Our copy, downloaded November 2026, is in this [Google Drive folder](https://drive.google.com/drive/folders/1aOx02l4NyH0qeYMKguOWbP4XZtki5pGU). | The data is public domain (CC0). Our Drive copy is shared with NYU accounts only. The file is too large for GitHub, so it is not committed. | Download into `data/raw/` |
| `population.csv` | Our World in Data, [Population, 10,000 BCE to 2023](https://ourworldindata.org/grapher/population) | CC BY | Already included in `data/raw/` |
| Met Collection API | [metmuseum.github.io](https://metmuseum.github.io/) | Public, no key needed. The Met asks for at most 80 requests per second. | Used only by the on-view check in `notebooks/Q1_Q4_Tables.ipynb`, the Q4 color pipeline, `src/burdick_cards.py`, and `src/download_burdick_images.py`. Images are public domain. Painting and Q9 card images are linked; a small set of Burdick and Egypt examples is stored in Milestone5/public/images/. |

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
| `paintings_color.json` | `archive/Milestone2/color/extract_colors.py` |
| `q9_burdick_cards.json` | `src/burdick_cards.py` |
| `q5_artists_credited.csv` | `Milestone5/scripts/prepare-q5.js` |
| `q11_acquisition.csv`, `q11_mma_seasons.csv` | `Milestone5/scripts/prepare-q11.js` |
| `q12_top_artists.csv`, `q12_top_donors.csv`, `q12_burdick_makers.csv`, `q12_burdick_on_view.csv`, `q12_donor_stats.json` | `Milestone5/scripts/prepare-q12.js` |
| `q12_burdick_examples.json` | `Milestone5/scripts/prepare-q12-examples.js` |

The Q4 color measurements are not rebuilt by `run_pipeline.sh`, because doing so downloads about 1,900 painting images from the Met API. To rebuild them, run `python archive/Milestone2/color/extract_colors.py` from the repo root. Images are cached in `color/cache/`, so later runs are fast.

The example cards under the Q9 chart are not rebuilt by `run_pipeline.sh` either, because `src/burdick_cards.py` asks the Met API for each card's image link. To rebuild them, run `python src/burdick_cards.py` from the repo root after cleaning the data. The page only links to the Met's images.

## Milestones

Earlier class milestone folders (`Milestone2/`–`Milestone4/`) are archived under `archive/`; the graded class submission is preserved intact at tag `v1.0-class` (`31ea236`). The commit links open the original class repository at the time of each submission.

| Milestone | Submitted | Commit | Folder | Report |
|---|---|---|---|---|
| Proposal | | | | [Project Proposal](reports/Project%20Proposal.pdf) |
| Milestone 2 | Nov 2 | [`b6079c5`](https://github.com/mariiaonokhina/met-buried-art/tree/b6079c5) | `archive/Milestone2/` | [Milestone 2 Report](reports/Info%20Visualization%20Milestone%202%20Report%20-%20Google%20Docs.pdf) |
| Milestone 3 | Nov 16 | [`b881512`](https://github.com/mariiaonokhina/met-buried-art/tree/b881512) | `archive/Milestone3/` | [Milestone 3 Write-Up](reports/Milestone%203%20Info%20Visualization%20Write%20Up.pdf) |
| Milestone 4 | Nov 30 | [`d00ae75`](https://github.com/mariiaonokhina/met-buried-art/tree/d00ae75) | `archive/Milestone4/` | [Milestone 4 Report](reports/Buried%20Art_%20Milestone%20%234.pdf) |
| Final (class) | Dec 10 | `31ea236` (`v1.0-class`) | `Milestone5/` | [Final Write-Up](reports/Buried_Art__Final_Write-up_final_update.pdf) · [Poster](reports/Buried_Art_Poster_FINAL.pdf) |

## Changes in the final milestone

New questions and pages
  - Q9: the largest donors and each acquisition method, with how much of each is on view, and example Burdick trading cards
  - Q10: every department's display rate, and the Egyptian collection split by where it was excavated
  - Highlights: how many of the objects the Met flags as highlights are on view, by department
  - Q7: an "Only Egyptian Art" option on the second heatmap
  - Q11–Q14 and a second view of Q5, added as tabs on the Egypt, Artists and Donors pages: how the Egyptian objects on view were acquired, the top artists with publishers included and by acquisition source, the largest donors by share of the collection, and the whole Burdick collection
  - One Page Version: the whole story on a single page, with the Egyptian expeditions and Burdick sections

Redesigns
  - Q3: redrawn from a slope graph to ribbons
  - Navigation: questions grouped, with topic names instead of question numbers
  - Overview: a new introduction and summary of findings
  - Burdick's total now counts every credit line that names him (39,213 objects), the same rule in every chart
  - Question numbers removed from chart titles, a lighter hand-drawn style

Milestone 4 feedback
  - Q1 and Q10 now explain and cite where the Egypt findings come from
  - Q10 adds sourced context on partage, the colonial history of the division of finds, and the Met's returns of objects to Egypt
  - The AI use section names model versions and what was kept or rewritten
  - Milestone reports are linked in the Milestones table
  - Analysis text was checked against the data, and numbers that disagreed between pages were fixed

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
archive/
  Milestone2/           Milestone 2 submission; color/ holds the Q4 color pipeline
  Milestone3/           Milestone 3 submission (kept as submitted)
  Milestone4/           Milestone 4 submission (kept as submitted)
Milestone5/             current website: pages/, src/ (one chart file per question), public/data/, scripts/, notes/ (story outline)
reports/                project proposal, milestone reports, final write-up and poster (PDF)
```

## Credits

Original NYU CS-GY 6313 (Fall 2026) project by Team 4 ([`mariiaonokhina/met-buried-art`](https://github.com/mariiaonokhina/met-buried-art)), continued in this fork by Jorge Morales with permission from Brandon Kim and Mariia Onokhina.

- **Shared:** Project ideation and question formulation.
- **Jorge Morales:** Q2, Q3, and Q4 visualizations and analysis; Q5 visualization redesign; Rough.js hand-drawn styling; local data pipeline redesign; final milestone Q9, Q10, and Highlights visualizations and analysis, Q7 Egyptian Art view, Q3 ribbon redesign, integrating Q11–Q14 tabs and analysis, overview introduction, grouped navigation, sourced context for Q1 and Q10, README, and final write-up.
- **Brandon Kim:** Q1, Q5, and Q6 visualizations and analysis; overall narrative and story outline; background research; final milestone Q11–Q14 visualizations, Q5 publishers view, and One Page Version.
- **Mariia Onokhina:** Q6, Q7, and Q8 visualizations and analysis; initial Q5 visualization sketch; initial multipage website setup; GitHub repository organization; Milestone 5 styling improvements; Netlify hosting for the class site.

## License

Code in this repository is licensed under the [MIT License](LICENSE) (agreed by all three authors). The Metropolitan Museum of Art Open Access dataset is in the public domain ([CC0](https://github.com/metmuseum/openaccess)), and `data/raw/population.csv` is from Our World in Data under CC BY.

## AI use

We used generative AI (Claude and ChatGPT) during this project for troubleshooting and implementation of certain data processing tasks, including region derivation, color extraction, and gender parsing. Any code written by AI was reviewed, tested, and implemented by a member of the team. Project ideation, analysis decisions, sketches, and written conclusions were not generated by AI.

- Claude Opus 5.5 was used to help create the region derivation and cleaning code (`src/derive.py`, `src/regions.py`, and fixes to `src/clean.py`) and the painting color pipeline (`Milestone2/color/extract_colors.py`).
- ChatGPT 6.2 Sol was used by Mariia to assist with sketching and debugging visualization code in Python for Q5-Q8, accounting for approximately 15% of the code. It helped us prototype data transformations and give more focus to semantic meaning and design. We then selected the final visualizations for Milestone 2 and wrote the initial analysis.
- ChatGPT 6.2 Sol was used by Mariia to generate about 40% of the initial JavaScript code for Q7 and Q8 (`prepare-q7.js` and `prepare-q8.js`), which process the full dataset locally, organize the objects into categories, and generate smaller CSV files for the D3 charts so the website does not load the full dataset directly in the browser. Most of the JavaScript was a direct translation of Python code written earlier, so ChatGPT was used to quickly draft code for later customization. All generated lines were manually revised.
- ChatGPT 6.2 Sol was used by Mariia to generate approximately 20% of the initial code for the multipage website after all of the charts had been completed for Milestone 3. ChatGPT helped us structure the website and insert the visualizations, allowing us to focus more on the charts. Later on, Claude Opus 5.5 restructured the page navigation and created hierarchical structure to the pages. The team reviewed and revised the generated code and integrated the analysis and AI Usage Disclosure.
- ChatGPT 6.2 Sol was used by Mariia to debug charts that stopped appearing after they were moved into the `Milestone3` folder. ChatGPT identified a path mismatch, and a team member fixed and tested the paths.
- Claude Opus 5.5 was used to mock up different styling options and troubleshoot the implementation of [Rough.js](https://roughjs.com/) when it was not rendering properly.
- Claude was used when putting together the `story.md` outline to write and run quick exploratory queries. These were brief checks like "# of acquisitions with MMA excavation" or "% of Burdick acquisitions on display". These were high-level checks used to scan for characters and stories and find interesting candidates, before we write more robust and detailed scripts and visualizations to dive deeper into these stories.
- Claude Opus 5.5 drafted the data scripts for the Milestone 5 additions (src/acquisitions.py, src/highlights.py, src/burdick cards.py)/. It also built the tabs that add
Q11–Q14 to the site. We reviewed and tested every change before committing it. It also checked the numbers in our analysis text against the data, aided in research for context additions Q10, and carried out a review for typos and inconsistencies throughout our project.
- Claude Haiku 5.5 was used by Mariia for brainstorming 20 ideas of what styling changes to make to the website to enhance its look and feel. 8 of the suggestions were implemented in Milestone 5. Used Claude Haiku 5.5 to implement 2 of those changes (the drop cap letter in the “Overview” page, as well as the brushstrokes in title and navigation). The rest of the changes were made manually.