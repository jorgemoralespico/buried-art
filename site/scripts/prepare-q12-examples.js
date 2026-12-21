import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { parse } from "csv-parse/sync";

// Usage: node scripts/prepare-q12-examples.js
// Reads the sample images downloaded by ../src/download_burdick_images.py --per-maker 5
// (one folder per maker group under ../data/images/burdick/), copies up to 5 per group into
// public/images/burdick/, and writes public/data/q12_burdick_examples.json:
//   { "<maker>": [{id, file, title, date}], ... }
// Groups with no downloadable (public-domain) images get an empty list.

const PER_GROUP = 5;
const imagesIn = new URL("../../data/images/burdick/", import.meta.url);
const imagesOut = new URL("../public/images/burdick/", import.meta.url);
const makersPath = new URL("../public/data/q12_burdick_makers.csv", import.meta.url);
const outPath = new URL("../public/data/q12_burdick_examples.json", import.meta.url);

// Same folder names the Python downloader uses
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const makers = parse(await readFile(makersPath), { columns: true }).map(d => d.maker);
await mkdir(imagesOut, { recursive: true });

const examples = {};
for (const maker of makers) {
  const dir = new URL(`${slug(maker)}/`, imagesIn);
  const metaPath = new URL("metadata.jsonl", dir);
  examples[maker] = [];
  if (!existsSync(metaPath)) {
    console.warn(`${maker}: no folder ${dir.pathname}`);
    continue;
  }
  const seen = new Set();
  const lines = (await readFile(metaPath, "utf8")).split("\n").filter(Boolean).map(JSON.parse);
  for (const d of lines) {
    if (!d.file || seen.has(d.objectID) || examples[maker].length >= PER_GROUP) continue;
    seen.add(d.objectID);
    const file = `${slug(maker)}-${d.file}`;
    await copyFile(new URL(d.file, dir), new URL(file, imagesOut));
    examples[maker].push({ id: d.objectID, file, title: d.title, date: d.date });
  }
  console.log(`${maker}: ${examples[maker].length} images`);
}

await writeFile(outPath, JSON.stringify(examples, null, 2) + "\n");
console.log(`Wrote ${outPath.pathname}`);
