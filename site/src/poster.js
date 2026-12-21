// Poster (pages/poster.html): draws the charts at their printed size on a 36 x 24 in sheet.
//
// Each chart file draws in a fixed coordinate space ("const width = 900;") with labels about
// 11 units tall, and its SVG is scaled to the box it sits in. To print those labels at 20pt or
// more, the chart is laid out in fewer units: this file loads each chart's own source as text
// (Vite's ?raw import), swaps in a width and height that make one unit PX_PER_UNIT CSS px, and
// runs the copy as a module. The chart files and the other pages are not changed.
//
// It also draws a poster version of the Burdick dot grid (Q13): one band per card maker, each
// keyed by an example card above it, and the one card on view enlarged.

import paintSrc from "./paint.js?raw";
import q3Src from "./chart_q3.js?raw";
import q11Src from "./chart_q11.js?raw";
import q14Src from "./chart_q14.js?raw";
import {PIGMENTS, INK} from "./paint.js";

const PT = 96 / 72;                 // CSS px per printed point (the sheet is laid out at 96 px/in)
const MIN_PT = 20.5;                // smallest chart text on the printed poster

const paintUrl = URL.createObjectURL(new Blob([paintSrc], {type: "text/javascript"}));

// Run a copy of a chart's source with some constants swapped
async function runChart(src, swaps) {
  let text = src.replace(/from\s*["'][^"']*paint\.js[^"']*["']/g, `from "${paintUrl}"`);
  for (const [find, replace] of swaps) {
    if (!text.includes(find)) console.warn("Poster: chart source no longer contains", find);
    text = text.replace(find, replace);
  }
  const url = URL.createObjectURL(new Blob([text], {type: "text/javascript"}));
  try { await import(url); } finally { URL.revokeObjectURL(url); }
}

// Box a chart has to fill, in true (unzoomed) CSS px
const sizeOf = el => ({width: el.clientWidth, height: el.clientHeight});

const sheet = document.getElementById("sheet");

// ---------- Fig. 1: regions, whole collection vs. on view (Q3, region view) ----------
async function drawRegions() {
  const box = sizeOf(document.getElementById("q3-chart"));
  const k = MIN_PT * PT / 12;                       // its smallest labels are 12 units
  const width = Math.round(box.width / k);
  const height = Math.round(box.height / k);
  const top = 52;
  await runChart(q3Src, [
    ["const width = 900;", `const width = ${width};`],
    ["const height = 560;", `const height = ${height};`],
    ["const top = 70;", `const top = ${top};`],
    ["const colH = 460;", `const colH = ${height - top - 40};`],
    ["const colW = 36;", "const colW = 30;"],
    ["const xRight = 620;", "const xRight = width - 262;"],
    ["const xLeft = 240;", "const xLeft = 232;"],
    [".attr(\"font-size\", 11).attr(\"fill\", INK_2)\n    .text(sub);", ".attr(\"font-size\", 12).attr(\"fill\", INK_2)\n    .text(sub);"],
  ]);
}

// ---------- Fig. 2: the Met's field seasons (Q11, second part only) ----------
const SEASON_MARGIN = {top: 30, right: 8, bottom: 44, left: 50};
async function drawSeasons() {
  const box = sizeOf(document.getElementById("q11-chart"));
  const k = MIN_PT * PT / 11;
  const width = Math.round(box.width / k);
  const height = Math.round(box.height / k);
  await runChart(q11Src, [
    ["const width = 900;", `const width = ${width};`],
    ["const seasonHeight = 380;", `const seasonHeight = ${height};`],
    ["const margin = {top: 50, right: 20, bottom: 50, left: 60};", `const margin = ${JSON.stringify(SEASON_MARGIN)};`],
  ]);
  return {width, height};
}

// Leader lines from three field seasons to their photos under the chart
async function drawSeasonLeaders({width, height}) {
  const block = document.getElementById("season-block");
  const svg = block.querySelectorAll("#q11-chart svg")[1];
  const seasons = await d3.csv("../data/q11_mma_seasons.csv", d3.autoType);
  const w = width - SEASON_MARGIN.left - SEASON_MARGIN.right;
  const sh = height - SEASON_MARGIN.top - SEASON_MARGIN.bottom;
  const x = d3.scaleBand().domain(seasons.map(d => d.year)).range([0, w]).padding(0.15);
  const y = d3.scaleLinear().domain([0, d3.max(seasons, d => d.objects)]).range([sh, 0]).nice();

  const layer = d3.select(block).select("svg.leaders");
  const draw = () => {
    layer.selectAll("*").remove();
    const b = block.getBoundingClientRect();
    const s = svg.getBoundingClientRect();
    const unit = s.width / width;
    layer.attr("viewBox", `0 0 ${b.width} ${b.height}`);
    for (const fig of block.querySelectorAll(".photo[data-year]")) {
      const d = seasons.find(r => r.year === +fig.dataset.year);
      const bx = s.left - b.left + (SEASON_MARGIN.left + x(d.year) + x.bandwidth() / 2) * unit;
      const by = s.top - b.top + (SEASON_MARGIN.top + y(d.objects / 2)) * unit;
      const f = fig.querySelector("img, .ph").getBoundingClientRect();
      const fx = f.left - b.left + f.width / 2, fy = f.top - b.top;
      layer.append("line").attr("x1", bx).attr("y1", by).attr("x2", fx).attr("y2", fy - 4)
        .attr("stroke", INK).attr("stroke-width", 3 * b.width / block.offsetWidth);
      layer.append("circle").attr("cx", bx).attr("cy", by).attr("r", 7 * b.width / block.offsetWidth)
        .attr("fill", INK);
    }
  };
  draw();
  addEventListener("resize", draw);
  addEventListener("beforeprint", draw);
  addEventListener("afterprint", draw);
}

// ---------- Fig. 3: largest donors (Q14), top 10, one line per donor ----------
async function drawDonors() {
  const box = sizeOf(document.getElementById("q14-chart"));
  const k = MIN_PT * PT / 11;
  const width = Math.round(box.width / k);
  const rows = 10;
  const row = Math.max(20, Math.floor((box.height / k - 80) / rows));
  await runChart(q14Src, [
    ["const width = 900;", `const width = ${width};`],
    ["const ROW = 32;", `const ROW = ${row};`],
    ["d3.csv(DONORS_PATH, d3.autoType),", `d3.csv(DONORS_PATH, d3.autoType).then(rows => rows.slice(0, ${rows})),`],
    ["const donorMargin = {top: 40, right: 110, bottom: 40, left: 240};", "const donorMargin = {top: 44, right: 74, bottom: 34, left: 168};"],
    [".attr(\"x\", plotWidth + 12)\n  .attr(\"y\", -4)", ".attr(\"x\", plotWidth + 22)\n  .attr(\"y\", -4)"],
    [".attr(\"x\", plotWidth + 12)\n  .attr(\"y\", dy.bandwidth() / 2)", ".attr(\"x\", plotWidth + 22)\n  .attr(\"y\", dy.bandwidth() / 2)"],
    [".attr(\"dy\", \"-0.15em\")", ".attr(\"dy\", \"0.35em\")"],
    [".text(d => d.department);", ".text(\"\");"],
    ["donorMargin.top + 8})`)", "donorMargin.top + 4})`)"],
    [".attr(\"transform\", (d, i) => `translate(${i * 100},0)`);", ".attr(\"transform\", (d, i) => `translate(${i * 110},0)`);"],
    [".attr(\"y\", donors.length * ROW + 34)", ".attr(\"y\", donors.length * ROW + 30)"],
  ]);
}

// ---------- Fig. 4: every Burdick object as a dot, keyed by example cards ----------
// Wide and narrow bands alternate, so the captions of the two narrowest bands do not collide
const BAND_NAMES = {
  "W. Duke, Sons & Co.": "W. Duke & Sons",
  "Goodwin & Company": "Goodwin & Co.",
  "Kinney Brothers Tobacco Company": "Kinney Brothers",
  "American Tobacco Company": "American Tobacco",
  "Allen & Ginter": "Allen & Ginter",
};
async function drawBurdickGrid() {
  const fmt = d3.format(",");
  const [makers, [onView], examples] = await Promise.all([
    d3.csv("../data/q12_burdick_makers.csv", d3.autoType),
    d3.csv("../data/q12_burdick_on_view.csv"),
    d3.json("../data/q12_burdick_examples.json"),
  ]);
  const total = d3.sum(makers, d => d.objects);
  const named = Object.keys(BAND_NAMES);
  const colors = [PIGMENTS.ultramarine, PIGMENTS.vermilion, PIGMENTS.verdigris, PIGMENTS.ochre, PIGMENTS.madder];
  // five keyed makers, every other maker as one grey band, and objects with no maker recorded
  const bands = [
    ...named.map((m, i) => ({maker: m, label: BAND_NAMES[m], objects: makers.find(d => d.maker === m).objects,
      color: colors[i], card: examples[m][0]})),
    {maker: "Other makers", label: "Other makers", objects: d3.sum(makers.filter(d => !named.includes(d.maker) && d.maker !== "No maker recorded"), d => d.objects), color: "#a79f93"},
    {maker: "No maker recorded", label: "No maker recorded", objects: makers.find(d => d.maker === "No maker recorded").objects, color: "#d6cdbf", onView: true},
  ];

  const wrap = document.getElementById("grid-wrap");
  const key = document.getElementById("grid-key");
  const W = wrap.clientWidth, H = wrap.clientHeight;
  const GAP = 8;

  // largest cell that fits every band, each band in whole columns, within the box
  let cell = 12, rowsN, cols;
  for (; cell > 1; cell -= 0.02) {
    rowsN = Math.floor(H / cell);
    cols = d3.sum(bands, b => Math.ceil(b.objects / rowsN));
    if (cols * cell + GAP * (bands.length - 1) <= W) break;
  }
  const gridW = cols * cell + GAP * (bands.length - 1);
  const gridH = rowsN * cell;
  let x = (W - gridW) / 2;
  for (const b of bands) {
    b.x = x;
    b.cols = Math.ceil(b.objects / rowsN);
    b.width = b.cols * cell;
    x += b.width + GAP;
  }

  // dots on a canvas, at print resolution
  const ratio = Math.max(window.devicePixelRatio || 1, 3.2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  wrap.append(canvas);
  const ctx = canvas.getContext("2d");
  ctx.scale(ratio, ratio);
  const top = (H - gridH) / 2;
  const r = cell * 0.43;
  for (const b of bands) {
    ctx.fillStyle = b.color;
    for (let i = 0; i < b.objects; i++) {
      if (b.onView && i === 0) continue;     // the card on view is drawn on top, in ink
      const cx = b.x + Math.floor(i / rowsN) * cell + cell / 2;
      const cy = top + (i % rowsN) * cell + cell / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, 2 * Math.PI);
      ctx.fill();
    }
  }

  // overlay: the on-view dot, its leader line up to the card, and labels on the grey bands
  const ov = d3.select(wrap).append("svg")
    .attr("class", "grid-overlay")
    .attr("viewBox", `0 0 ${W} ${H}`);
  const nm = bands.at(-1);
  const hx = nm.x + cell / 2, hy = top + cell / 2;
  ov.append("circle").attr("cx", hx).attr("cy", hy).attr("r", cell * 0.8).attr("fill", INK);
  ov.append("circle").attr("cx", hx).attr("cy", hy).attr("r", cell * 5)
    .attr("fill", "none").attr("stroke", INK).attr("stroke-width", 4);

  for (const b of bands.filter(b => !b.card)) {
    const label = ov.append("text")
      .attr("class", "band-label")
      .attr("x", b.x + b.width / 2).attr("y", top + gridH / 2)
      .attr("text-anchor", "middle");
    label.append("tspan").attr("x", b.x + b.width / 2).attr("dy", "-0.2em").attr("font-weight", 700).text(b.label);
    label.append("tspan").attr("x", b.x + b.width / 2).attr("dy", "1.2em").text(`${fmt(b.objects)} objects`);
  }

  // key: an example card above each colored band, ruled in the band's color
  for (const b of bands.filter(b => b.card)) {
    const item = document.createElement("figure");
    item.className = "key-card";
    item.style.left = `${b.x}px`;
    item.style.width = `${b.width}px`;
    item.style.setProperty("--cap", `${b.width}px`);
    item.style.setProperty("--band", b.color);
    item.innerHTML = `<img src="../images/burdick/${b.card.file}" alt="">` +
      `<figcaption><b>${b.label}</b>${fmt(b.objects)}</figcaption>`;
    key.append(item);
  }

  // the card on view, enlarged, above the "no maker" band, with its leader line
  const tm = document.getElementById("on-view-card");
  const tmImg = tm.querySelector("img");
  const place = () => {
    const imgW = tmImg.offsetWidth;
    // the figure is "[1 of 39,213 + caption] [card]": the card starts just left of the dot
    tm.style.left = `${Math.min(W - tm.offsetWidth, hx - 24 + imgW - tm.offsetWidth)}px`;
    const wb = wrap.getBoundingClientRect(), ib = tmImg.getBoundingClientRect();
    const s = wb.width / W;                          // the sheet may be zoomed to fit the window
    ov.selectAll("line.lead").remove();
    ov.append("line").attr("class", "lead")
      .attr("x1", hx).attr("y1", hy - cell * 5.2)
      .attr("x2", hx).attr("y2", (ib.bottom - wb.top) / s + 4)
      .attr("stroke", INK).attr("stroke-width", 4);
  };
  if (tmImg.complete) place(); else tmImg.addEventListener("load", place);
  document.getElementById("tm-caption").textContent =
    `${onView.title}, ${onView.date}. On view in gallery ${onView.gallery}.`;
}

// ---------- Run, then fit the sheet to the window ----------
const fit = () => { sheet.style.zoom = Math.min(1, (window.innerWidth - 48) / (36 * 96)); };

// measure the boxes only once the web fonts have set the text around them
await document.fonts.ready;
const seasons = drawSeasons();
await Promise.all([drawRegions(), seasons, drawDonors(), drawBurdickGrid()]);
fit();
addEventListener("resize", fit);
addEventListener("beforeprint", () => { sheet.style.zoom = 1; });
addEventListener("afterprint", fit);
await drawSeasonLeaders(await seasons);
