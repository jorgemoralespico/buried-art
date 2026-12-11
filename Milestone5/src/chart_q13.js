// Q13: Every object in the Burdick collection, one dot each
// Data: q12_burdick_makers.csv, q12_burdick_on_view.csv (scripts/prepare-q12.js),
//       q12_burdick_examples.json (scripts/prepare-q12-examples.js)

import {CATEGORY_COLORS, INK, INK_2, GRAPHITE, roughRect, roughLine} from "./paint.js";

// Data
const MAKERS_PATH = "../data/q12_burdick_makers.csv";
const ON_VIEW_PATH = "../data/q12_burdick_on_view.csv";
const EXAMPLES_PATH = "../data/q12_burdick_examples.json";
const IMAGES_DIR = "../images/burdick/";

// Chart size
const width = 900;

// Page text
const CHART_ID = "q13-chart";
const TITLE = "Q13: Inside the Burdick collection";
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

// Example cards: one per maker, underlined in that maker's dot color, so the grid below
// reads as "this many cards like these". Click a card to open it on the Met's website.
const exampleCards = makers
  .map(d => ({maker: d.maker, objects: d.objects, card: (examples[d.maker] ?? [])[0]}))
  .filter(d => d.card);

if (exampleCards.length) {
  const cardRow = container.append("div").attr("class", "maker-cards");
  const cardLink = cardRow.selectAll("a")
    .data(exampleCards)
    .join("a")
      .attr("class", "maker-card")
      .attr("href", d => `https://www.metmuseum.org/art/collection/search/${d.card.id}`)
      .attr("target", "_blank")
      .attr("rel", "noopener")
      .attr("title", d => d.card.title)
      .style("--maker-color", d => dotColor(d.maker));
  cardLink.append("img")
    .attr("src", d => IMAGES_DIR + d.card.file)
    .attr("alt", d => d.card.title)
    .attr("loading", "lazy");
  cardLink.append("span")
    .attr("class", "maker-card-label")
    .text(d => d.maker);
  cardLink.append("span")
    .attr("class", "maker-card-meta")
    .text(d => `${d.card.date} · ${fmt(d.objects)} objects`);
}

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
const dotRadius = 1.7;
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
