import { createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parse } from "csv-parse";

// Usage: node scripts/prepare-q5.js [path/to/MetObjects_clean.csv]
//
// Q5 table counted the same way as Q12 (scripts/prepare-q12.js), so the two charts agree:
// an object's artist is the first name credited on it (derive.py's `artist` column), whatever
// the role, so publishers such as W. Duke, Sons & Co. count. "Unknown", "Anonymous..." and
// "Unidentified..." are not artists.
//
// Writes public/data/q5_artists_credited.csv: artist, department, in_collection, on_view
// (department = the department holding most of that artist's objects)
const inputPath = process.argv[2]
  ? resolve(process.argv[2])
  : new URL("../data/local/MetObjects_clean.csv", import.meta.url);
const outputPath = new URL("../public/data/q5_artists_credited.csv", import.meta.url);

// Same test as prepare-q12.js
const isNamed = artist => artist && !/^(unknown|anonymous|unidentified)/i.test(artist);

// CSV quoting: wrap text in quotes and double any quotes inside it
const csvLine = values => values.map(v => (typeof v === "string" ? `"${v.replaceAll('"', '""')}"` : v)).join(",");

const artists = new Map();   // artist -> {objects, onView, departments: Map}

const parser = createReadStream(inputPath).pipe(
  parse({ columns: true, bom: true, skip_empty_lines: true }),
);

for await (const row of parser) {
  const artist = (row.artist ?? "").trim();
  if (!isNamed(artist)) continue;
  const count = artists.get(artist) ?? { objects: 0, onView: 0, departments: new Map() };
  count.objects += 1;
  if (row.on_view === "True") count.onView += 1;
  count.departments.set(row.Department, (count.departments.get(row.Department) ?? 0) + 1);
  artists.set(artist, count);
}

const mainDepartment = departments => [...departments].sort((a, b) => b[1] - a[1])[0][0];

const lines = ["artist,department,in_collection,on_view"];
[...artists]
  .sort((a, b) => b[1].onView - a[1].onView || b[1].objects - a[1].objects)
  .forEach(([artist, c]) => lines.push(csvLine([artist, mainDepartment(c.departments), c.objects, c.onView])));

await mkdir(new URL(".", outputPath), { recursive: true });
await writeFile(outputPath, `${lines.join("\n")}\n`, "utf8");
console.log(`Wrote ${artists.size.toLocaleString()} artists to ${outputPath.pathname}.`);
