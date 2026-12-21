import { createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parse } from "csv-parse";

// Usage: node scripts/prepare-q11.js [path/to/MetObjects_clean.csv]
const inputPath = process.argv[2]
  ? resolve(process.argv[2])
  : new URL("../data/local/MetObjects_clean.csv", import.meta.url);
const outputDirectory = new URL("../public/data/", import.meta.url);
const groupsPath = new URL("q11_acquisition.csv", outputDirectory);
const seasonsPath = new URL("q11_mma_seasons.csv", outputDirectory);

// Order used by the visualization
const groupOrder = ["MMA excavations", "Excavated by others", "Purchased", "Donated", "Other"];

// Excavation field takes priority: "MMA excavations, 1920–22" = the Met's own
// Egyptian Expedition (1906–1936). Their credit lines are mostly "Rogers Fund",
// the fund that paid for the digs, so the Excavation field is the better signal.
function getExcavation(excavation) {
  if (!excavation) return null;
  if (/\bMMA\b/.test(excavation)) return "MMA excavations";
  return "Excavated by others";
}

// Objects with no excavation record are sorted by their credit line
function getAcquisition(creditLine) {
  const credit = creditLine.toLowerCase();
  if (credit.includes("bequest")) return "Donated";
  if (/purchase|fund/.test(credit)) return "Purchased";
  if (/gift|given|donat/.test(credit)) return "Donated";
  return "Other";   // exchanges, and "Museum Accession" with no recorded source
}

function getGroup(excavation, creditLine) {
  return getExcavation(excavation) ?? getAcquisition(creditLine);
}

// First 4-digit year in the Excavation text = start of the field season
function getSeasonYear(excavation) {
  const match = excavation.match(/\b(1[89]\d\d|20\d\d)\b/);
  return match ? Number(match[1]) : null;
}

function addCount(map, key, onView) {
  const count = map.get(key) ?? { onView: 0, objects: 0 };
  count.objects += 1;
  if (onView) count.onView += 1;
  map.set(key, count);
}

const groups = new Map();
const seasons = new Map();
let mmaWithoutYear = 0;
let egyptianCount = 0;

const parser = createReadStream(inputPath).pipe(
  parse({ columns: true, bom: true, skip_empty_lines: true }),
);

for await (const row of parser) {
  if (row.Department !== "Egyptian Art") continue;
  egyptianCount += 1;

  // Use the derived on_view column from derive.py (excludes non-gallery spaces like Watson Library)
  const onView = row.on_view === "True";
  const excavation = (row.Excavation ?? "").trim();
  const group = getGroup(excavation, row["Credit Line"] ?? "");
  addCount(groups, group, onView);

  if (group === "MMA excavations") {
    const year = getSeasonYear(excavation);
    if (year === null) mmaWithoutYear += 1;
    else addCount(seasons, year, onView);
  }
}

const groupLines = ["group,onView,objects,share"];
for (const group of groupOrder) {
  const count = groups.get(group) ?? { onView: 0, objects: 0 };
  groupLines.push([JSON.stringify(group), count.onView, count.objects, count.objects / egyptianCount].join(","));
}

// Fill every year in the range so gaps (e.g. WWI) show as empty bars
const years = [...seasons.keys()];
const seasonLines = ["year,onView,objects"];
for (let year = Math.min(...years); year <= Math.max(...years); year += 1) {
  const count = seasons.get(year) ?? { onView: 0, objects: 0 };
  seasonLines.push([year, count.onView, count.objects].join(","));
}

await mkdir(outputDirectory, { recursive: true });
await writeFile(groupsPath, `${groupLines.join("\n")}\n`, "utf8");
await writeFile(seasonsPath, `${seasonLines.join("\n")}\n`, "utf8");

console.log(`Read ${egyptianCount.toLocaleString()} Egyptian Art objects.`);
console.log(`MMA objects with no season year: ${mmaWithoutYear.toLocaleString()}.`);
console.log(`Wrote ${groupsPath.pathname} and ${seasonsPath.pathname}.`);
