import { createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { parse } from "csv-parse";

const inputPath = new URL("../data/local/MetObjects_clean.csv", import.meta.url);
const outputDirectory = new URL("../public/data/", import.meta.url);
const outputPath = new URL("q7.csv", outputDirectory);

// Define arbitrary size groups in the order used by the visualizaton
const sizeOrder = ["<5 cm", "5-10", "10-25", "25-50", "50-100", "100+ cm", "No size"];

// Check for each of these material key words from top to bottom (the first match wins)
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

const counts = {
  "All departments": new Map(),
  "Without Egyptian Art": new Map(),
  "Only Egyptian Art": new Map(),
};

const materialNames = new Set();

function getLargestCentimeters(dimensions) {
  // Use regex to match
  const centimeterParts = dimensions.match(/[\d.×xX ]+cm/g) ?? [];
  const numbers = centimeterParts.flatMap((part) => part.match(/\d+\.?\d*/g) ?? []).map(Number);

  // Return the largest cm measurement or Nan
  return numbers.length === 0 ? Number.NaN : Math.max(...numbers);
}

// Put the largest measurement into one of the charts size groups
function getSizeBin(dimensions) {
  const size = getLargestCentimeters(dimensions);
  if (!Number.isFinite(size) || size === 0) return "No size";
  if (size <= 5) return "<5 cm";
  if (size <= 10) return "5-10";
  if (size <= 25) return "10-25";
  if (size <= 50) return "25-50";
  if (size <= 100) return "50-100";
  return "100+ cm";
}

// Turn the medium text into a material group
function getMaterial(mediumValue) {
  const medium = mediumValue.toLowerCase();
  if (!medium || medium === "[no medium available]") return "No medium listed";
  return materials.find(([, pattern]) => pattern.test(medium))?.[0] ?? "Other";
}

// Add one object to  size andmaterial group
function addCount(map, category, onView) {
  const count = map.get(category) ?? { onView: 0, objects: 0 };
  count.objects += 1;
  if (onView) count.onView += 1;
  map.set(category, count);
}

// Read one CSV row at a time 
const parser = createReadStream(inputPath).pipe(
  parse({ columns: true, bom: true, skip_empty_lines: true }),
);

let rowCount = 0;

// Clean and count each object
for await (const row of parser) {
  rowCount += 1;

  // Use the derived on_view column from derive.py (excludes non-gallery spaces like Watson Library)
  const onView = row.on_view === "True";
  const size = getSizeBin(row.Dimensions ?? "");
  const material = getMaterial(row.Medium ?? "");
  materialNames.add(material);

  addCount(counts["All departments"], `${size}\t${material}`, onView);

  // Count the object again in the comparison group when it is not Egyptian Art.
  // Count it in exactly one of the two department groups: Egyptian Art alone, or everything else.
  if (row.Department !== "Egyptian Art") {
    addCount(counts["Without Egyptian Art"], `${size}\t${material}`, onView);
  } else {
    addCount(counts["Only Egyptian Art"], `${size}\t${material}`, onView);
  }
}

const scopes = ["All departments", "Without Egyptian Art", "Only Egyptian Art"];
const materialOrder = [...materialNames].sort();
const lines = ["size,material,scope,onView,objects,percent"];

// Make one output row for every size,material, and department scope
for (const size of sizeOrder) {
  for (const material of materialOrder) {
    for (const scope of scopes) {
      const count = counts[scope].get(`${size}\t${material}`) ?? { onView: 0, objects: 0 };

      // Calculate the percentage of objects that are on view rn
      const percent = count.objects === 0 ? 0 : (count.onView / count.objects) * 100;
      lines.push([
        JSON.stringify(size), JSON.stringify(material), JSON.stringify(scope),
        count.onView, count.objects, percent,
      ].join(","));
    }
  }
}

// Save the processed CSV for question 7
await mkdir(outputDirectory, { recursive: true });
await writeFile(outputPath, `${lines.join("\n")}\n`, "utf8");

console.log(`Read ${rowCount.toLocaleString()} objects.`);
console.log(`Wrote ${outputPath.pathname}.`);
