import { createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parse } from "csv-parse";

// Usage: node scripts/prepare-q12.js [path/to/MetObjects_clean.csv]
const inputPath = process.argv[2]
  ? resolve(process.argv[2])
  : new URL("../data/local/MetObjects_clean.csv", import.meta.url);
const outputDirectory = new URL("../public/data/", import.meta.url);
const artistsPath = new URL("q12_top_artists.csv", outputDirectory);
const makersPath = new URL("q12_burdick_makers.csv", outputDirectory);
const onViewPath = new URL("q12_burdick_on_view.csv", outputDirectory);

const TOP_ARTISTS = 20;   // bars in panel 1
const TOP_MAKERS = 7;     // makers with their own color in the dot grid, the rest are "Other makers"

// Any credit line naming Jefferson R. Burdick: his gift, his 1981 bequest,
// and 2017 purchases paid for by the bequest
const isBurdick = creditLine => /burdick/i.test(creditLine);

// "Unknown", "Anonymous, French, 19th century", "Unidentified artist" are not artists
const isNamed = artist => artist && !/^(unknown|anonymous|unidentified)/i.test(artist);

const csvLine = values => values.map(v => (typeof v === "string" ? JSON.stringify(v) : v)).join(",");

const artists = new Map();   // artist -> {objects, burdick, onView}
const makers = new Map();    // Burdick maker -> {objects, onView}
const burdickOnView = [];
let total = 0;
let totalOnView = 0;
let burdickTotal = 0;

const parser = createReadStream(inputPath).pipe(
  parse({ columns: true, bom: true, skip_empty_lines: true }),
);

for await (const row of parser) {
  total += 1;
  const onView = row.on_view === "True";
  if (onView) totalOnView += 1;
  const burdick = isBurdick(row["Credit Line"] ?? "");
  const artist = (row.artist ?? "").trim();

  if (isNamed(artist)) {
    const count = artists.get(artist) ?? { objects: 0, burdick: 0, onView: 0 };
    count.objects += 1;
    if (burdick) count.burdick += 1;
    if (onView) count.onView += 1;
    artists.set(artist, count);
  }

  if (burdick) {
    burdickTotal += 1;
    const maker = artist || "No maker recorded";
    const count = makers.get(maker) ?? { objects: 0, onView: 0 };
    count.objects += 1;
    if (onView) count.onView += 1;
    makers.set(maker, count);
    if (onView) {
      burdickOnView.push([row["Object ID"], row.Title, row["Object Date"], row["Gallery Number"], maker]);
    }
  }
}

// Panel 1: the named artists with the most objects at the Met
const artistLines = ["artist,objects,burdick,onView"];
[...artists]
  .sort((a, b) => b[1].objects - a[1].objects)
  .slice(0, TOP_ARTISTS)
  .forEach(([artist, c]) => artistLines.push(csvLine([artist, c.objects, c.burdick, c.onView])));

// Panel 2: Burdick objects by maker, largest makers first, the rest folded into "Other makers"
const sortedMakers = [...makers]
  .filter(([maker]) => maker !== "No maker recorded")
  .sort((a, b) => b[1].objects - a[1].objects);
const makerLines = ["maker,objects,onView"];
const other = { objects: 0, onView: 0 };
sortedMakers.forEach(([maker, c], i) => {
  if (i < TOP_MAKERS) makerLines.push(csvLine([maker, c.objects, c.onView]));
  else { other.objects += c.objects; other.onView += c.onView; }
});
const noMaker = makers.get("No maker recorded") ?? { objects: 0, onView: 0 };
makerLines.push(csvLine(["Other makers", other.objects, other.onView]));
makerLines.push(csvLine(["No maker recorded", noMaker.objects, noMaker.onView]));

const onViewLines = ["objectId,title,date,gallery,maker", ...burdickOnView.map(csvLine)];

await mkdir(outputDirectory, { recursive: true });
await writeFile(artistsPath, `${artistLines.join("\n")}\n`, "utf8");
await writeFile(makersPath, `${makerLines.join("\n")}\n`, "utf8");
await writeFile(onViewPath, `${onViewLines.join("\n")}\n`, "utf8");

console.log(`Read ${total.toLocaleString()} objects, ${totalOnView.toLocaleString()} on view.`);
console.log(`Burdick: ${burdickTotal.toLocaleString()} objects, ${burdickOnView.length} on view.`);
console.log(`Wrote ${artistsPath.pathname}, ${makersPath.pathname} and ${onViewPath.pathname}.`);
