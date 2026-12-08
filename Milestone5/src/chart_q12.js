// Q12: The Jefferson R. Burdick collection
// Data: q12_top_artists.csv, q12_burdick_makers.csv, q12_burdick_on_view.csv (scripts/prepare-q12.js)
//

import {CATEGORY_COLORS, INK, INK_2, GRAPHITE, roughRect, roughLine} from "./paint.js";

// Data
const ARTISTS_PATH = "../data/q12_top_artists.csv";
const MAKERS_PATH = "../data/q12_burdick_makers.csv";
const ON_VIEW_PATH = "../data/q12_burdick_on_view.csv";
const EXAMPLES_PATH = "../data/q12_burdick_examples.json";   // scripts/prepare-q12-examples.js
const IMAGES_DIR = "../images/burdick/";

// Chart size
const width = 900;

// Page text
const CHART_ID = "q12-chart";
const TITLE = "Q12: The Burdick collection";
const QUESTION = "Where did the artists with huge collections but almost nothing on view come from?";

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(TITLE);

container.append("p")
  .attr("class", "question")
  .text(QUESTION);

container.append("p")
  .text("Jefferson R. Burdick collected trading cards and gave his collection to the Met. Most of its objects are cards made by tobacco companies and date from the 1880s to the 1940s. Objects are counted as Burdick's when their credit line names him (his gift, his 1981 bequest, and later purchases paid for by the bequest). A non-empty gallery number is used as a proxy for being on display.");

// Tooltip
const tooltip = container
  .append("div")
  .attr("class", "tooltip");

let tooltipHtml = null;
function showTooltip(event, html) {
  const box = container.node().getBoundingClientRect();
  // only rewrite the content when it changes, so thumbnails don't reload on every mousemove
  if (html !== tooltipHtml) tooltip.html(tooltipHtml = html);
  tooltip.style("opacity", 1);
  const tw = tooltip.node().offsetWidth, th = tooltip.node().offsetHeight;
  let left = event.clientX - box.left + 12, top = event.clientY - box.top + 12;
  if (left + tw > box.width) left = event.clientX - box.left - tw - 12;
  if (top + th > box.height) top = event.clientY - box.top - th - 12;
  tooltip
    .style("left", `${left}px`)
    .style("top", `${top}px`);
}

function hideTooltip() {
  tooltip.style("opacity", 0);
}

const fmt = d3.format(",");
const pct = d3.format(".0%");

// Load Data
const [artists, makers, [onViewObject], examples] = await Promise.all([
  d3.csv(ARTISTS_PATH, d3.autoType),
  d3.csv(MAKERS_PATH, d3.autoType),
  d3.csv(ON_VIEW_PATH),   // kept as text so gallery "099" stays "099"
  d3.json(EXAMPLES_PATH).catch(() => ({})),
]);

// Preload the example cards so they are ready the first time a block is hovered
Object.values(examples).flat().forEach(d => { new Image().src = IMAGES_DIR + d.file; });

const escapeHtml = text => String(text).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));

// A row of example cards for a maker, or a note when none can be shown
function examplesHtml(maker) {
  const list = examples[maker] ?? [];
  if (!list.length) {
    return `<div class="tooltip-note">No public-domain images available.</div>`;
  }
  return `<div class="tooltip-examples">${list.map(d =>
    `<img src="${IMAGES_DIR}${d.file}" alt="${escapeHtml(d.title)}" title="${escapeHtml(d.title)}">`).join("")}</div>`;
}

// Maker colors are shared by both panels: a maker's Burdick bar matches its block of dots
const OTHER_MAKERS = "#9d958a";
const NO_MAKER = "#d9d2c6";
const namedMakers = makers.filter(d => d.maker !== "Other makers" && d.maker !== "No maker recorded");
const makerColor = d3.scaleOrdinal(namedMakers.map(d => d.maker), CATEGORY_COLORS).unknown(OTHER_MAKERS);
const dotColor = maker => maker === "No maker recorded" ? NO_MAKER : makerColor(maker);

const burdickTotal = d3.sum(makers, d => d.objects);


// Part 1: the artists with the most objects at the Met, split by Burdick vs everything else
container.append("h3").text(`The ${artists.length} named artists with the most objects at the Met`);

const barRow = 24;
const barMargin = {top: 30, right: 110, bottom: 40, left: 220};
const barHeight = barMargin.top + barMargin.bottom + artists.length * barRow;
const bw = width - barMargin.left - barMargin.right;

const barSvg = container
  .append("svg")
  .attr("viewBox", `0 0 ${width} ${barHeight}`);

const bg = barSvg.append("g")
  .attr("transform", `translate(${barMargin.left},${barMargin.top})`);

const x = d3.scaleLinear()
  .domain([0, d3.max(artists, d => d.objects)])
  .range([0, bw])
  .nice();

const y = d3.scaleBand()
  .domain(artists.map(d => d.artist))
  .range([0, artists.length * barRow])
  .padding(0.25);

// Gridlines and x axis
for (const tick of x.ticks(5)) {
  roughLine(bg, x(tick), 0, x(tick), artists.length * barRow, {color: "#c4bdb3", width: 0.6});
}
bg.append("g")
  .attr("class", "axis")
  .attr("transform", `translate(0,${artists.length * barRow})`)
  .call(d3.axisBottom(x).ticks(5).tickSize(0).tickPadding(8).tickFormat(fmt))
  .call(a => a.select(".domain").remove())
  .call(a => a.selectAll("text").attr("fill", INK_2));

bg.append("text")
  .attr("x", bw / 2)
  .attr("y", artists.length * barRow + 34)
  .attr("text-anchor", "middle")
  .attr("font-size", 11)
  .attr("fill", INK_2)
  .text("Objects in the collection");

// Column header for the on-view counts
bg.append("text")
  .attr("x", bw + 12)
  .attr("y", -12)
  .attr("font-size", 11)
  .attr("font-weight", 600)
  .attr("fill", INK_2)
  .text("On view");

const rows = bg.selectAll("g.artist")
  .data(artists)
  .join("g")
    .attr("class", "artist")
    .attr("transform", d => `translate(0,${y(d.artist)})`);

// solid = from Burdick (in the maker's color), hatched = acquired any other way
rows.each(function (d) {
  const group = d3.select(this);
  const h = y.bandwidth();
  if (d.burdick > 0) roughRect(group, 0, 0, x(d.burdick), h, {fill: makerColor(d.artist)});
  if (d.objects > d.burdick) roughRect(group, x(d.burdick), 0, x(d.objects) - x(d.burdick), h, {hatch: true});
});

rows.append("text")
  .attr("x", -8)
  .attr("y", y.bandwidth() / 2)
  .attr("dy", "0.35em")
  .attr("text-anchor", "end")
  .attr("font-size", 11)
  .attr("fill", INK)
  .text(d => d.artist);

rows.append("text")
  .attr("x", bw + 12)
  .attr("y", y.bandwidth() / 2)
  .attr("dy", "0.35em")
  .attr("font-size", 11)
  .attr("font-weight", d => d.onView === 0 ? 400 : 600)
  .attr("fill", d => d.onView === 0 ? GRAPHITE : INK)
  .text(d => fmt(d.onView));

// invisible hit area across the whole row
rows.append("rect")
  .attr("x", -barMargin.left)
  .attr("width", barMargin.left + bw + barMargin.right)
  .attr("height", y.bandwidth())
  .attr("fill", "transparent")
  .on("mousemove", (event, d) => showTooltip(event,
    `<b>${d.artist}</b><br>` +
    `${fmt(d.objects)} objects, ${fmt(d.onView)} on view<br>` +
    `${fmt(d.burdick)} from Burdick (${pct(d.burdick / d.objects)})`))
  .on("mouseleave", hideTooltip);

// Legend
const barLegend = barSvg.append("g")
  .attr("transform", `translate(${barMargin.left},10)`);
roughRect(barLegend, 0, 0, 12, 10, {fill: CATEGORY_COLORS[0]});
roughRect(barLegend, 15, 0, 12, 10, {fill: CATEGORY_COLORS[1]});
barLegend.append("text").attr("x", 33).attr("y", 5).attr("dy", "0.35em").attr("font-size", 11)
  .text("From Burdick (colored by maker)");
roughRect(barLegend, 230, 0, 12, 10, {hatch: true});
barLegend.append("text").attr("x", 248).attr("y", 5).attr("dy", "0.35em").attr("font-size", 11)
  .text("Acquired another way");

const allBurdick = artists.filter(d => d.burdick === d.objects || d.burdick / d.objects > 0.99);
container.append("p")
  .attr("class", "question")
  .text(`${allBurdick.length} of these ${artists.length} artists are trading card companies whose objects all came from Burdick, and none of them has a single object on view.`);


// Part 2: every Burdick object as one dot, with the one on view highlighted
container.append("h3").text(`All ${fmt(burdickTotal)} objects from the Burdick collection`);

// Legend
const legendItems = makers.map(d => ({label: d.maker, objects: d.objects, color: dotColor(d.maker)}));
const legendCols = 3;
const legendRow = 20;
const legendSvg = container.append("svg")
  .attr("viewBox", `0 0 ${width} ${Math.ceil(legendItems.length / legendCols) * legendRow + 6}`);

const legendItem = legendSvg.selectAll("g")
  .data(legendItems)
  .join("g")
    .attr("transform", (d, i) => `translate(${(i % legendCols) * 300},${Math.floor(i / legendCols) * legendRow + 4})`);

legendItem.each(function (d) {
  roughRect(d3.select(this), 0, 0, 10, 10, {fill: d.color});
});

legendItem.append("text")
  .attr("x", 16)
  .attr("y", 5)
  .attr("dy", "0.35em")
  .attr("font-size", 11)
  .text(d => `${d.label} (${fmt(d.objects)})`);

// Grid: drawn on a canvas, since 39k Rough.js shapes would be far too slow
const cell = 3.6;
const dotRadius = 1.25;
const cols = Math.floor((width - 20) / cell);
const gridRows = Math.ceil(burdickTotal / cols);
const gridTop = 10;
const gridLeft = (width - cols * cell) / 2;
// On-view card under the grid: line down from the dot, card image, label to its left
const CARD_W = 72, CARD_H = 116, CARD_GAP = 22;
const gridHeight = gridTop + gridRows * cell + CARD_GAP + CARD_H + 12;   // room under the grid for the annotation

// One entry per dot, in maker order. The object on view goes last in its block (the last dot overall).
const dots = [];
for (const d of makers) {
  for (let i = 0; i < d.objects; i++) dots.push({maker: d.maker, objects: d.objects, makerOnView: d.onView, onView: false});
}
const highlightIndex = dots.length - 1;
dots[highlightIndex].onView = true;

const position = i => ({
  cx: gridLeft + (i % cols) * cell + cell / 2,
  cy: gridTop + Math.floor(i / cols) * cell + cell / 2,
});

const gridWrap = container.append("div")
  .style("position", "relative");

const canvas = gridWrap.append("canvas")
  .style("display", "block")
  .style("width", "100%")
  .node();

const ratio = window.devicePixelRatio || 1;
canvas.width = Math.round(width * ratio);
canvas.height = Math.round(gridHeight * ratio);
canvas.style.aspectRatio = `${width} / ${gridHeight}`;

const ctx = canvas.getContext("2d");
ctx.scale(ratio, ratio);
ctx.globalAlpha = 0.8;
dots.forEach((d, i) => {
  if (d.onView) return;
  const {cx, cy} = position(i);
  ctx.fillStyle = dotColor(d.maker);
  ctx.beginPath();
  ctx.arc(cx, cy, dotRadius, 0, 2 * Math.PI);
  ctx.fill();
});
ctx.globalAlpha = 1;

// Overlay for the highlighted dot and its annotation, in the same coordinates as the canvas
const overlay = gridWrap.append("svg")
  .attr("viewBox", `0 0 ${width} ${gridHeight}`)
  .style("position", "absolute")
  .style("inset", "0")
  .style("pointer-events", "none");

const {cx: hx, cy: hy} = position(highlightIndex);
overlay.append("circle")
  .attr("cx", hx).attr("cy", hy).attr("r", 2.4)
  .attr("fill", INK);
overlay.append("circle")
  .attr("cx", hx).attr("cy", hy).attr("r", 9)
  .attr("fill", "none")
  .attr("stroke", INK)
  .attr("stroke-width", 1.5);

const cardX = hx - CARD_W / 2;
const cardY = gridTop + gridRows * cell + CARD_GAP;
roughLine(overlay, hx, hy + 10, hx, cardY - 2, {color: INK});

// The card itself. The Met API has no image for it (not public domain), so this shows a
// placeholder unless an image is saved at public/images/burdick/<Object ID>.jpg.
// Clicking it opens the object's page on the Met website.
const card = overlay.append("a")
  .attr("href", `https://www.metmuseum.org/art/collection/search/${onViewObject.objectId}`)
  .attr("target", "_blank")
  .attr("rel", "noopener")
  .style("pointer-events", "auto");
card.append("title").text(`${onViewObject.title} (opens on metmuseum.org)`);
const cardFrame = card.append("rect")
  .attr("x", cardX).attr("y", cardY)
  .attr("width", CARD_W).attr("height", CARD_H)
  .attr("rx", 2)
  .attr("fill", "#efe8dc")
  .attr("stroke", GRAPHITE)
  .attr("stroke-dasharray", "3 2");
const placeholder = card.append("text")
  .attr("x", hx).attr("y", cardY + CARD_H / 2 - 6)
  .attr("text-anchor", "middle")
  .attr("font-size", 9.5)
  .attr("fill", INK_2);
["Image not", "available", "(rights", "restricted)"].forEach((line, i) =>
  placeholder.append("tspan").attr("x", hx).attr("dy", i ? 11 : 0).text(line));

const cardImage = new Image();
cardImage.onload = () => {
  // fit the image's own proportions inside the card box
  const scale = Math.min(CARD_W / cardImage.naturalWidth, CARD_H / cardImage.naturalHeight);
  const w = cardImage.naturalWidth * scale, h = cardImage.naturalHeight * scale;
  placeholder.remove();
  card.append("image")
    .attr("href", cardImage.src)
    .attr("x", hx - w / 2).attr("y", cardY)
    .attr("width", w).attr("height", h);
  // thin outline drawn over the image
  cardFrame.raise()
    .attr("x", hx - w / 2).attr("width", w).attr("height", h)
    .attr("fill", "none").attr("stroke-dasharray", null);
};
cardImage.src = `${IMAGES_DIR}${onViewObject.objectId}.jpg`;

// Label to the left of the card
const labelX = cardX - 12;
const labelY = cardY + CARD_H / 2 - 4;
const label = overlay.append("text")
  .attr("x", labelX)
  .attr("y", labelY)
  .attr("text-anchor", "end")
  .attr("fill", INK);
label.append("tspan")
  .attr("font-size", 13)
  .attr("font-weight", 600)
  .text(`The only one on view: ${onViewObject.title}`);
label.append("tspan")
  .attr("x", labelX)
  .attr("dy", 17)
  .attr("font-size", 11)
  .attr("fill", INK_2)
  .text(`${onViewObject.date}, gallery ${onViewObject.gallery}`);

// Hover: find the dot under the pointer
const hoverRing = overlay.append("circle")
  .attr("r", 3)
  .attr("fill", "none")
  .attr("stroke", INK)
  .attr("stroke-width", 1)
  .style("opacity", 0);

d3.select(canvas)
  .on("mousemove", event => {
    const box = canvas.getBoundingClientRect();
    const px = (event.clientX - box.left) * width / box.width;
    const py = (event.clientY - box.top) * gridHeight / box.height;
    const col = Math.floor((px - gridLeft) / cell);
    const row = Math.floor((py - gridTop) / cell);
    const i = row * cols + col;
    if (col < 0 || col >= cols || row < 0 || i >= dots.length) {
      hideTooltip();
      hoverRing.style("opacity", 0);
      return;
    }
    const d = dots[i];
    const {cx, cy} = position(i);
    hoverRing.attr("cx", cx).attr("cy", cy).style("opacity", 1);
    showTooltip(event, d.onView
      ? `<b>${onViewObject.title}</b><br>${onViewObject.date}<br>On view in gallery ${onViewObject.gallery}`
      : `<b>${d.maker}</b><br>${fmt(d.objects)} Burdick objects, ${d.makerOnView ? fmt(d.makerOnView) : "none"} on view${examplesHtml(d.maker)}`);
  })
  .on("mouseleave", () => {
    hideTooltip();
    hoverRing.style("opacity", 0);
  });

container.append("p")
  .attr("class", "question")
  .text(`1 dot = 1 object. ${fmt(burdickTotal - 1)} of the ${fmt(burdickTotal)} objects are in storage.`);
