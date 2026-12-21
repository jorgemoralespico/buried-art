import { createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { parse } from "csv-parse";

const inputPath = new URL("../data/local/MetObjects_clean.csv", import.meta.url);
const outputDirectory = new URL("../public/data/", import.meta.url);
const mediumOutputPath = new URL("q8_medium.csv", outputDirectory);
const themeOutputPath = new URL("q8_theme.csv", outputDirectory);

// Keep the historical periods in chronological order (same as in mileston 2)
const periods = ["BCE", "1-999", "1000-1499", "1500-1699", "1700-1799", "1800-1899", "1900+"];

// Same as in q7, check for each of these material key words from top to bottom (the first match wins)
const materials = [
  ["Photograph", /photograph|gelatin|albumen|negative/],
  ["Print", /etching|engraving|lithograph|woodcut|aquatint|\bprint/],
  ["Painting", /\boil\b|tempera|canvas/],
  ["Ceramic", /terracotta|ceramic|porcelain|earthenware|faience|pottery|stoneware/],
  ["Drawing / paper", /\bink\b|graphite|watercolor|chalk|\bpaper\b/],
  ["Textile", /silk|cotton|wool|linen|\blace\b/],
  ["Glass", /glass/],
  ["Stone", /stone|marble|alabaster|ivory/],
  ["Metal", /\bgold\b|silver|bronze|steel|\biron\b|copper|brass|\bmetal/],
  ["Wood", /\bwood\b|bamboo|lacquer/],
];

// Group selected tags into five themes.
const themes = {
  People: ["Men", "Women", "Portraits", "Human Figures", "Boys", "Girls", "Children"],
  Animals: ["Birds", "Horses", "Animals", "Dogs", "Lions", "Fish"],
  Nature: ["Flowers", "Trees", "Leaves", "Plants", "Landscapes", "Mountains"],
  Religion: ["Christ", "Angels", "Saints", "Virgin Mary", "Madonna and Child", "Buddhism", "Buddha"],
  Buildings: ["Buildings", "Architecture", "Houses", "Cities", "Bridges", "Churches"],
};

// Lookup from an individual tag to its theme.
const tagToTheme = new Map();
for (const [theme, tags] of Object.entries(themes)) {
  for (const tag of tags) tagToTheme.set(tag, theme);
}

// Store the counts used to calculate %
const periodTotals = new Map();
const taggedPeriodTotals = new Map();
const mediumCounts = new Map();
const themeObjectIds = new Map();

// Turn the medium text into a material group
function getMaterial(mediumValue) {
  const medium = mediumValue.toLowerCase();
  if (!medium || medium === "[no medium available]") return "No medium listed";
  return materials.find(([, pattern]) => pattern.test(medium))?.[0] ?? "Other";
}

// Use the middle of an object's date range to choose it's period
function getPeriod(beginValue, endValue) {
  if (!beginValue || !endValue) return null;

  const begin = Number(beginValue);
  const end = Number(endValue);
  if (!Number.isFinite(begin) || !Number.isFinite(end)) return null;
  // Skip missing, reversed, zero and future dates
  if (begin > end || end > 2026 || (begin === 0 && end === 0)) return null;

  const year = (begin + end) / 2;
  if (year < 1) return "BCE";
  if (year < 1000) return "1-999";
  if (year < 1500) return "1000-1499";
  if (year < 1700) return "1500-1699";
  if (year < 1800) return "1700-1799";
  if (year < 1900) return "1800-1899";
  return "1900+";
}

function increment(map, key) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

// Read one CSV row at a time 
const parser = createReadStream(inputPath).pipe(
  parse({ columns: true, bom: true, skip_empty_lines: true }),
);

let rowCount = 0;

// Assign each valid object to a period, material, and any matching themes
for await (const row of parser) {
  rowCount += 1;

  const period = getPeriod(row["Object Begin Date"] ?? "", row["Object End Date"] ?? "");
  // Cannot use an object when its  period is unknown
  if (!period) continue;

  increment(periodTotals, period);

  const material = getMaterial(row.Medium ?? "");
  increment(mediumCounts, `${period}\t${material}`);

  const tagsValue = row.Tags ?? "";
  if (!tagsValue) continue;

  increment(taggedPeriodTotals, period);

  // Count an object once per theme
  const objectThemes = new Set(
    tagsValue
      .split("|")
      .map((tag) => tagToTheme.get(tag))
      .filter((theme) => Boolean(theme)),
  );

  const objectId = row["Object ID"] ?? `row-${rowCount}`;
  for (const theme of objectThemes) {
    const key = `${period}\t${theme}`;
    const ids = themeObjectIds.get(key) ?? new Set();
    ids.add(objectId);
    themeObjectIds.set(key, ids);
  }
}

const mediumLines = ["period,material,objects,periodTotal,percent"];
const materialNames = [
  "Ceramic", "Drawing / paper", "Glass", "Metal", "No medium listed", "Other",
  "Painting", "Photograph", "Print", "Stone", "Textile", "Wood",
];

// Calculate the material percentage inside each time period
for (const period of periods) {
  const total = periodTotals.get(period) ?? 0;
  for (const material of materialNames) {
    const objects = mediumCounts.get(`${period}\t${material}`) ?? 0;
    const percent = total === 0 ? 0 : (objects / total) * 100;
    mediumLines.push([JSON.stringify(period), JSON.stringify(material), objects, total, percent].join(","));
  }
}

const themeLines = ["period,theme,objects,taggedObjects,percent"];
// Calculate each theme as a percentage of tagged objects in the period
for (const period of periods) {
  const taggedObjects = taggedPeriodTotals.get(period) ?? 0;
  for (const theme of Object.keys(themes)) {
    const objects = themeObjectIds.get(`${period}\t${theme}`)?.size ?? 0;
    const percent = taggedObjects === 0 ? 0 : (objects / taggedObjects) * 100;
    themeLines.push([JSON.stringify(period), JSON.stringify(theme), objects, taggedObjects, percent].join(","));
  }
}

// Saved processed CSVs for question 8
await mkdir(outputDirectory, { recursive: true });
await writeFile(mediumOutputPath, `${mediumLines.join("\n")}\n`, "utf8");
await writeFile(themeOutputPath, `${themeLines.join("\n")}\n`, "utf8");

console.log(`Read ${rowCount.toLocaleString()} objects.`);
console.log(`Wrote ${mediumOutputPath.pathname}.`);
console.log(`Wrote ${themeOutputPath.pathname}.`);
