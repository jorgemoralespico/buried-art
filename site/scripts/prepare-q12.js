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

const donorsPath = new URL("q12_top_donors.csv", outputDirectory);
const donorStatsPath = new URL("q12_donor_stats.json", outputDirectory);

const TOP_ARTISTS = 20;   // bars in panel 1
const TOP_DONORS = 15;    // bars in panel 2
const TOP_MAKERS = 7;     // makers with their own color in the dot grid (Q13), the rest are "Other makers"

// Any credit line naming Jefferson R. Burdick: his gift, his 1981 bequest,
// and 2017 purchases paid for by the bequest
const isBurdick = creditLine => /burdick/i.test(creditLine);
const BURDICK = "Jefferson R. Burdick";

// "Unknown", "Anonymous, French, 19th century", "Unidentified artist" are not artists
const isNamed = artist => artist && !/^(unknown|anonymous|unidentified)/i.test(artist);

// Donor = the name after "Gift of" or "Bequest of", up to the first comma, semicolon or year
// (same rule as src/acquisitions.py). Burdick's purchases count as his, like everywhere in Q12.
const DONOR_PATTERN = /(?:Gift|Bequest) of (.+?)(?:,|;|\s\d{4}|$)/;
const DONOR_ALIASES = {
  "Mrs. H. O. Havemeyer": "H. O. Havemeyer family",
  "Mr. and Mrs. H. O. Havemeyer": "H. O. Havemeyer family",
  "H. O. Havemeyer": "H. O. Havemeyer family",
  "the Brooklyn Museum": "Brooklyn Museum",
};
const NOT_A_DONOR = new Set(["the artist", "the artists", "various donors", "anonymous"]);
function donorOf(creditLine, burdick) {
  if (burdick) return BURDICK;
  const match = creditLine.match(DONOR_PATTERN);
  if (!match) return null;
  const name = DONOR_ALIASES[match[1].trim()] ?? match[1].trim();
  return NOT_A_DONOR.has(name.toLowerCase()) ? null : name;
}

// How a non-Burdick object was acquired: the first of these words in the credit line
// (same rule as src/acquisitions.py), so "Rogers Fund and Edward S. Harkness Gift" is a purchase
const METHODS = [["gift", /\bgift\b/], ["bequest", /\bbequest\b/], ["purchase", /\bpurchase|\bfunds?\b/]];
function methodOf(creditLine) {
  const text = creditLine.toLowerCase();
  let best = "other", bestAt = Infinity;
  for (const [method, pattern] of METHODS) {
    const at = text.search(pattern);
    if (at >= 0 && at < bestAt) { best = method; bestAt = at; }
  }
  return best;
}

// Panel 1 sources: the few donors/archives behind large blocks of the top artists get their own column,
// every other gift or bequest goes into otherDonors, the rest by method (purchase / other)
const NAMED_DONORS = {
  [BURDICK]: "burdick",
  "William Brewster": "brewster",
  "Edwin De T. Bechtel": "bechtel",
  "Mrs. Edwin De T. Bechtel": "bechtel",
  "Felicia Meyer Marsh": "marsh",
};
const SOURCES = ["burdick", "evansArchive", "brewster", "bechtel", "marsh", "otherDonors", "purchase", "other"];
function sourceOf(creditLine, donor) {
  if (/walker evans archive/i.test(creditLine)) return "evansArchive";
  if (donor && NAMED_DONORS[donor]) return NAMED_DONORS[donor];
  const method = methodOf(creditLine);
  return method === "gift" || method === "bequest" ? "otherDonors" : method;
}

// CSV quoting: wrap text in quotes and double any quotes inside it
const csvLine = values => values.map(v => (typeof v === "string" ? `"${v.replaceAll('"', '""')}"` : v)).join(",");

const artists = new Map();   // artist -> {objects, onView, <one count per SOURCES>, otherDonorNames: Set}
const donors = new Map();    // donor -> {objects, onView, departments: Map(department -> count)}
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

  const donor = donorOf(row["Credit Line"] ?? "", burdick);
  if (donor) {
    const count = donors.get(donor) ?? { objects: 0, onView: 0, departments: new Map() };
    count.objects += 1;
    if (onView) count.onView += 1;
    const department = row.Department ?? "";
    count.departments.set(department, (count.departments.get(department) ?? 0) + 1);
    donors.set(donor, count);
  }

  if (isNamed(artist)) {
    const count = artists.get(artist)
      ?? { objects: 0, onView: 0, ...Object.fromEntries(SOURCES.map(k => [k, 0])), otherDonorNames: new Set() };
    count.objects += 1;
    const source = sourceOf(row["Credit Line"] ?? "", donor);
    count[source] += 1;
    if (source === "otherDonors" && donor) count.otherDonorNames.add(donor);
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
// the SOURCES columns add up to objects
const artistLines = [["artist", "objects", ...SOURCES, "onView"].join(",")];
const topArtists = [...artists]
  .sort((a, b) => b[1].objects - a[1].objects)
  .slice(0, TOP_ARTISTS);
topArtists.forEach(([artist, c]) => artistLines.push(csvLine([artist, c.objects, ...SOURCES.map(k => c[k]), c.onView])));
// how many different donors are folded into otherDonors across these artists (for the legend)
const otherDonorCount = new Set(topArtists.flatMap(([, c]) => [...c.otherDonorNames])).size;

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

// Panel 2: the largest donors, as a share of the whole collection
const sortedDonors = [...donors].sort((a, b) => b[1].objects - a[1].objects);
// department = the department holding most of the donor's objects (shown under the name, like Q9)
const mainDepartment = c => [...c.departments].sort((a, b) => b[1] - a[1])[0][0];
const donorLines = ["donor,department,objects,onView,share"];
sortedDonors.slice(0, TOP_DONORS)
  .forEach(([donor, c]) => donorLines.push(csvLine([donor, mainDepartment(c), c.objects, c.onView, c.objects / total])));

// Context for the caption: how big a typical gift is
const giftSizes = sortedDonors.map(([, c]) => c.objects).sort((a, b) => a - b);
const donorStats = {
  topArtistsOtherDonors: otherDonorCount,
  totalObjects: total,
  donors: giftSizes.length,
  medianObjects: giftSizes[Math.floor(giftSizes.length / 2)],
  singleObjectDonors: giftSizes.filter(n => n === 1).length,
};

await mkdir(outputDirectory, { recursive: true });
await writeFile(artistsPath, `${artistLines.join("\n")}\n`, "utf8");
await writeFile(makersPath, `${makerLines.join("\n")}\n`, "utf8");
await writeFile(onViewPath, `${onViewLines.join("\n")}\n`, "utf8");
await writeFile(donorsPath, `${donorLines.join("\n")}\n`, "utf8");
await writeFile(donorStatsPath, `${JSON.stringify(donorStats, null, 2)}\n`, "utf8");

console.log(`Read ${total.toLocaleString()} objects, ${totalOnView.toLocaleString()} on view.`);
console.log(`Burdick: ${burdickTotal.toLocaleString()} objects, ${burdickOnView.length} on view.`);
console.log(`Wrote ${artistsPath.pathname}, ${makersPath.pathname}, ${onViewPath.pathname}, ` +
            `${donorsPath.pathname} and ${donorStatsPath.pathname}.`);
