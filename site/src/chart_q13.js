// Q13: Every object in the Burdick collection, one dot each
// Data: q12_burdick_makers.csv, q12_burdick_on_view.csv (scripts/prepare-q12.js),
//       q12_burdick_examples.json (scripts/prepare-q12-examples.js)

import {CATEGORY_COLORS, INK, INK_2, GRAPHITE, roughRect, roughLine} from "./paint.js";
import {isNarrow, pin, phase, easeInOut} from "./scroll.js";

// Data
const MAKERS_PATH = "/data/q12_burdick_makers.csv";
const ON_VIEW_PATH = "/data/q12_burdick_on_view.csv";
const EXAMPLES_PATH = "/data/q12_burdick_examples.json";
const IMAGES_DIR = "/images/burdick/";

// Chart size
const width = isNarrow ? 340 : 900;

// Page text
const CHART_ID = "q13-chart";
const TITLE = "Inside the Burdick collection";
const QUESTION = "How much of Burdick's collection actually reaches the galleries?";

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(container.attr("data-title") ?? TITLE);

container.append("p")
  .attr("class", "question")
  .text(container.attr("data-question") ?? QUESTION);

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

// Load Data
const [makers, [onViewObject], examples] = await Promise.all([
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

// Maker colors, one per large card company
const OTHER_MAKERS = "#9d958a";
const NO_MAKER = "#d9d2c6";
const namedMakers = makers.filter(d => d.maker !== "Other makers" && d.maker !== "No maker recorded");
const makerColor = d3.scaleOrdinal(namedMakers.map(d => d.maker), CATEGORY_COLORS).unknown(OTHER_MAKERS);
const dotColor = maker => maker === "No maker recorded" ? NO_MAKER : makerColor(maker);

const burdickTotal = d3.sum(makers, d => d.objects);

const count = container.append("h3").attr("class", "dot-count").text(`All ${fmt(burdickTotal)} objects from the Burdick collection`);

// Legend
const legendItems = makers.map(d => ({label: d.maker, objects: d.objects, color: dotColor(d.maker)}));
const legendCols = isNarrow ? 1 : 3;
const legendRow = isNarrow ? 16 : 20;
const legendSvg = container.append("svg")
  .attr("viewBox", `0 0 ${width} ${Math.ceil(legendItems.length / legendCols) * legendRow + 6}`)
  .classed("fits", isNarrow);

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
// (cells are small enough for the whole grid and its card to fit on one screen)
const cell = isNarrow ? 2 : 3;
const dotRadius = isNarrow ? 0.9 : 1.4;
const cols = Math.floor((width - (isNarrow ? 0 : 20)) / cell);
const gridRows = Math.ceil(burdickTotal / cols);
const gridTop = 10;
const gridLeft = (width - cols * cell) / 2;
// On-view card under the grid: line down from the dot, card image, label to its left
const CARD_W = isNarrow ? 80 : 90, CARD_H = isNarrow ? 128 : 144, CARD_GAP = 24;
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

const ratio = Math.max(2, window.devicePixelRatio || 1);
canvas.width = Math.round(width * ratio);
canvas.height = Math.round(gridHeight * ratio);
canvas.style.aspectRatio = `${width} / ${gridHeight}`;

// All the dots are drawn once, off screen; each scroll step only copies the part it needs
const sheet = document.createElement("canvas");
sheet.width = canvas.width;
sheet.height = canvas.height;
const sheetCtx = sheet.getContext("2d");
sheetCtx.scale(ratio, ratio);
sheetCtx.globalAlpha = 0.8;
dots.forEach((d, i) => {
  if (d.onView) return;
  const {cx, cy} = position(i);
  sheetCtx.fillStyle = dotColor(d.maker);
  sheetCtx.beginPath();
  sheetCtx.arc(cx, cy, dotRadius, 0, 2 * Math.PI);
  sheetCtx.fill();
});

const ctx = canvas.getContext("2d");
// shown: how many dots are out so far. dim: 0 = full color, 1 = lights down
function paintDots(shown, dim) {
  const fullRows = Math.floor(shown / cols), rest = shown % cols;
  const rowTop = Math.round((gridTop + fullRows * cell) * ratio), rowBottom = Math.round((gridTop + (fullRows + 1) * cell) * ratio);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 1 - 0.72 * dim;
  if (rowTop > 0) ctx.drawImage(sheet, 0, 0, sheet.width, rowTop, 0, 0, sheet.width, rowTop);
  const restWidth = Math.round((gridLeft + rest * cell) * ratio);
  if (rest) ctx.drawImage(sheet, 0, rowTop, restWidth, rowBottom - rowTop, 0, rowTop, restWidth, rowBottom - rowTop);
}

// Overlay for the highlighted dot and its annotation, in the same coordinates as the canvas
const overlay = gridWrap.append("svg")
  .attr("viewBox", `0 0 ${width} ${gridHeight}`)
  .style("position", "absolute")
  .style("inset", "0")
  .style("margin", "0")        // the global `.chart svg` margin would shift this off the canvas
  .style("min-width", "0")
  .style("height", "100%")
  .style("pointer-events", "none");

const {cx: hx, cy: hy} = position(highlightIndex);
const lastDot = overlay.append("circle")
  .attr("cx", hx).attr("cy", hy).attr("r", 2.4)
  .attr("fill", INK);
const ring = overlay.append("circle")
  .attr("cx", hx).attr("cy", hy).attr("r", 9)
  .attr("fill", "none")
  .attr("stroke", INK)
  .attr("stroke-width", 1.5);

const cardX = hx - CARD_W / 2;
const cardY = gridTop + gridRows * cell + CARD_GAP;
const cardLine = roughLine(overlay, hx, hy + 10, hx, cardY - 2, {color: INK});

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
  .text(isNarrow ? "The only one on view" : `The only one on view: ${onViewObject.title}`);
if (isNarrow) onViewObject.title.replace(/ from /, "|from ").split("|").forEach(line => label.append("tspan")
  .attr("x", labelX).attr("dy", 15).attr("font-size", 11).text(line));
label.append("tspan")
  .attr("x", labelX)
  .attr("dy", isNarrow ? 15 : 17)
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
    if (i >= shownDots || col < 0 || col >= cols || row < 0 || i >= dots.length) {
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

// The figure holds still while scrolling lays out all 39,213 objects and counts them. Then the
// lights go down on everything except the one that is on view, its card comes up, and the lights return.
let shownDots = dots.length;
pin(container.node(), t => {
  const laid = phase(t, 0.03, 0.52), dark = easeInOut(phase(t, 0.56, 0.66)), found = phase(t, 0.65, 0.74);
  const dim = dark * (1 - phase(t, 0.9, 1));
  shownDots = Math.round(laid * dots.length);
  paintDots(shownDots, dim);
  count.text(laid < 1
    ? `${fmt(shownDots)} of ${fmt(burdickTotal)} objects from the Burdick collection`
    : `All ${fmt(burdickTotal)} objects from the Burdick collection`);
  lastDot.attr("opacity", laid === 1 ? 1 : 0);
  ring.attr("opacity", dark > 0 ? 1 : 0).attr("r", 9 + 60 * (1 - dark));
  cardLine.attr("opacity", found > 0 ? 1 : 0);
  card.style("opacity", found);
  label.style("opacity", found);
}, {length: 1.6, focus: gridWrap.node()});
