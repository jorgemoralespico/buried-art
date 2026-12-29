// Q5: Composition by artist (whole collection only)
// Data: q5_artists_credited.csv (scripts/prepare-q5.js), counted the same way as Q12:
// first credited name on each object, publishers included

import {CATEGORY_COLORS, GRAPHITE, INK, textOn, roughRect} from "./paint.js";
import {isNarrow, traceDown} from "./scroll.js";
const DATA_PATH = "/data/q5_artists_credited.csv";

// Specify the chart's dimensions.
const width = isNarrow ? 340 : 1000;
const height = isNarrow ? 620 : 560;

// Number of artists with their own tile
const TOP_N = 20;

// Field and wording for the whole-collection view
const FIELD = "in_collection";
const NOUN = "objects in the collection";

// Page text
const CHART_ID = "q5_modified-chart";
const TITLE = "Composition by artist";
const QUESTION = "Do certain artists dominate the Met's collection, and are they the same artists that dominate what is on display?";

const container = d3.select(`#${CHART_ID}`);

container.append("h2")
    .attr("class", "chart-title")
    .text(container.attr("data-title") ?? TITLE);
container.append("p")
    .attr("class", "question")
    .text(container.attr("data-question") ?? QUESTION);

// Load data
const data = await d3.csv(DATA_PATH, d3.autoType);

// Number formats
const format = d3.format(",d");
const percent = d3.format(".1%");

// Wrap text inside tiles
function wrapLabel(name, tileWidth) {
  const maxChars = Math.max(1, Math.floor((tileWidth - 8) / 6.5));

  const lines = [];
  for (const word of name.split(/\s+/)) {
    const last = lines.length - 1;
    if (last >= 0 && (lines[last] + " " + word).length <= maxChars) {
      lines[last] += " " + word;
    } else {
      lines.push(word);
    }
  }
  return lines;
}

// Top N artists in the whole collection
const ranked = data
    .filter(d => d[FIELD] > 0)
    .sort((a, b) => d3.descending(a[FIELD], b[FIELD]));
const topN = ranked.slice(0, TOP_N);
const total = d3.sum(ranked, d => d[FIELD]);
const topTotal = d3.sum(topN, d => d[FIELD]);

// Department color scale
const tileCounts = d3.rollup(topN, v => v.length, d => d.department);
const departments = [...tileCounts.keys()].sort((a, b) => tileCounts.get(b) - tileCounts.get(a));
const DEPT_COLORS = [...CATEGORY_COLORS, "#f09da3", "#a569bf"];
const color = d3.scaleOrdinal(departments.slice(0, DEPT_COLORS.length), DEPT_COLORS).unknown(GRAPHITE);

// Highlight on view: off = plain department colors, on = hatched tiles painted up to the on-view share
let highlight = false;

const controls = container.append("div")
    .style("display", "flex")
    .style("justify-content", "center")
    .style("margin-bottom", "8px");

const highlightButton = controls.append("button")
    .attr("class", "view")
    .on("click", () => {
      highlight = !highlight;
      drawTiles();
    });

// Summary line
container.append("p")
    .style("text-align", "center")
    .style("margin", "0 0 8px")
    .style("font-size", "14px")
    .text(`${format(total)} ${NOUN} credit ${format(ranked.length)} named artists. ` +
          `The top ${TOP_N} account for ${percent(topTotal / total)}. Showing only those artists.`);

// SVG
const svg = container.append("svg")
    .attr("viewBox", [0, 0, width, height])
    .classed("fits", isNarrow)
    .attr("style", "max-width: 100%; height: auto; font: 11px sans-serif;");

// Legend
const legendDepartments = departments.slice(0, DEPT_COLORS.length);
if (departments.length > DEPT_COLORS.length) legendDepartments.push("Other departments");

const legendItem = container.append("div")
    .style("display", "flex")
    .style("flex-wrap", "wrap")
    .style("gap", "6px 16px")
    .style("justify-content", "center")
    .style("font-size", "12px")
    .style("margin-top", "8px")
  .selectAll("span.legend-item")
  .data(legendDepartments)
  .join("span")
    .attr("class", "legend-item")
    .style("display", "inline-flex")
    .style("align-items", "center")
    .style("gap", "5px");

legendItem.append("span")
    .style("width", "11px")
    .style("height", "11px")
    .style("border-radius", "2px")
    .style("background", d => color(d));

legendItem.append("span")
    .text(d => d);

// Key for painted vs hatched (shown only while highlighting)
const keyRow = container.append("div")
    .style("display", "flex")
    .style("gap", "16px")
    .style("justify-content", "center")
    .style("font-size", "12px")
    .style("margin-top", "6px");

const key = keyRow.selectAll("span")
  .data([
    {label: "On view", background: GRAPHITE},
    {label: "In storage", background: "repeating-linear-gradient(45deg, #a39b90 0 1px, transparent 1px 4px)"},
  ])
  .join("span")
    .style("display", "inline-flex")
    .style("align-items", "center")
    .style("gap", "5px");

key.append("span")
    .style("width", "14px")
    .style("height", "11px")
    .style("border", `1px solid ${GRAPHITE}`)
    .style("background", d => d.background);

key.append("span")
    .text(d => d.label);

// Tooltip
const tooltip = container.append("div")
    .attr("class", "tooltip");

function showTooltip(event, html) {
  const box = container.node().getBoundingClientRect();
  tooltip.html(html).style("opacity", 1);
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

function tooltipHtml(d) {
  return `<b>${d.artist}</b><br>${d.department}<br>` +
    `${format(d[FIELD])} ${NOUN}<br>` +
    `${format(d.on_view)} on view (${percent(onViewShare(d))})<br>` +
    `${percent(d[FIELD] / total)} of all ${NOUN}`;
}

// Compute the layout
const root = d3.treemap()
    .tile(d3.treemapSquarify)
    .size([width, height])
    .paddingInner(2)
    .round(true)
  (d3.hierarchy({children: topN})
    .sum(d => d[FIELD] ?? 0)
    .sort((a, b) => b.value - a.value));

// Share of an artist's objects that are on view
const onViewShare = d => d.in_collection > 0 ? d.on_view / d.in_collection : 0;

// Height of the painted (on view) part of a tile, filled up from the bottom
const fillHeight = d => Math.round((d.y1 - d.y0) * onViewShare(d.data));

// Tiles go in their own layer, under the labels, so they can be redrawn on toggle
const tileLayer = svg.append("g");

// Labels sit at the top of a tile: use the light-on-dark text only when the paint reaches them
const LABEL_SPACE = 44;
const labelColor = d => !highlight || (d.y1 - d.y0) - fillHeight(d) < LABEL_SPACE
    ? textOn(color(d.data.department)) : INK;

// Add a cell for each leaf of the hierarchy
const leaf = svg.append("g")
  .selectAll("g")
  .data(root.leaves())
  .join("g")
    .attr("transform", d => `translate(${d.x0},${d.y0})`);

// Transparent hit area for the tooltip
leaf.append("rect")
    .attr("fill", "transparent")
    .attr("width", d => d.x1 - d.x0)
    .attr("height", d => d.y1 - d.y0)
    .on("mousemove", (event, d) => showTooltip(event, tooltipHtml(d.data)))
    .on("mouseleave", hideTooltip);

// Append a clipPath to ensure text does not overflow
leaf.append("clipPath")
    .attr("id", (d, i) => (d.clipId = `q5m-clip-${i}`))
  .append("rect")
    .attr("width", d => d.x1 - d.x0)
    .attr("height", d => d.y1 - d.y0);

// Append text
const labels = leaf.append("text")
    .attr("clip-path", d => `url(#${d.clipId})`)
    .attr("pointer-events", "none");

labels
  .selectAll("tspan")
  .data(d => wrapLabel(d.data.artist, d.x1 - d.x0)
      .concat(`${format(d.value)} (${percent(d.value / total)})`))
  .join("tspan")
    .attr("x", 4)
    .attr("y", (d, i, nodes) => `${(i === nodes.length - 1) * 0.3 + 1.2 + i * 1.05}em`)
    .attr("font-weight", (d, i, nodes) => i === nodes.length - 1 ? null : 600)
    .attr("fill-opacity", (d, i, nodes) => i === nodes.length - 1 ? 0.8 : null)
    .text(d => d);

// Draw the tiles for the current mode
function drawTiles() {
  highlightButton
      .text(highlight ? "Show whole collection" : "Highlight on view")
      .style("font-weight", highlight ? 700 : 400)
      .style("background", highlight ? "var(--pressed)" : null);
  keyRow.style("display", highlight ? "flex" : "none");

  tileLayer.selectAll("*").remove();
  for (const d of root.leaves()) {
    const w = d.x1 - d.x0, h = d.y1 - d.y0;
    if (!highlight) {
      roughRect(tileLayer, d.x0, d.y0, w, h, {fill: color(d.data.department)});
      continue;
    }
    // Hatched (in storage), then painted from the bottom up to the on-view share
    const filled = fillHeight(d);
    // Border in the department color so the tile keeps its color even when mostly hatched
    roughRect(tileLayer, d.x0, d.y0, w, h, {hatch: true, stroke: color(d.data.department), strokeWidth: 1.5});
    if (filled > 0) roughRect(tileLayer, d.x0, d.y1 - filled, w, filled, {fill: color(d.data.department)});
  }

  labels.attr("fill", labelColor);
}

drawTiles();

// Optional right-angle bracket connecting an artist's treemap tile down to example photos (used on the story page)
const artistFinds = container.node().querySelector(".find-row[data-artist-finds]");
if (artistFinds) {
  container.node().append(artistFinds);
  const layer = container.append("svg").attr("class", "artist-leaders");
  traceDown(layer);
  const LEADER_COLOR = "#9a9082";
  const targetArtist = artistFinds.dataset.artist ?? "Walker Evans";
  const tile = root.leaves().find(d => d.data.artist === targetArtist);

  const drawLeaders = () => {
    layer.selectAll("*").remove();
    if (!tile) return;
    const lb = layer.node().getBoundingClientRect();
    const sb = svg.node().getBoundingClientRect();
    if (!lb.width || !sb.width) return;
    const unit = sb.width / width;
    layer.attr("viewBox", `0 0 ${lb.width} ${lb.height}`);

    const imgs = [...artistFinds.querySelectorAll("figure img")];
    if (!imgs.length) return;
    const targets = imgs.map(img => {
      const fb = img.getBoundingClientRect();
      return {x: fb.left - lb.left + fb.width / 2, y: fb.top - lb.top - 6};
    });

    const dotX = sb.left - lb.left + tile.x0 * unit;
    const dotY = sb.top - lb.top + ((tile.y0 + tile.y1) / 2) * unit;
    const gutterX = Math.max(8, dotX - 14);
    const railY = Math.min(...targets.map(t => t.y)) - 14;
    const rightMost = Math.max(...targets.map(t => t.x));

    // Trunk from left edge of the artist tile down the left margin, then horizontal rail across all photos
    layer.append("path")
      .attr("d", `M${dotX},${dotY} H${gutterX} V${railY} H${rightMost}`)
      .attr("fill", "none")
      .attr("stroke", LEADER_COLOR)
      .attr("stroke-width", 1.15)
      .attr("stroke-linecap", "round")
      .attr("stroke-linejoin", "round");

    for (const t of targets) {
      layer.append("path")
        .attr("d", `M${t.x},${railY} V${t.y}`)
        .attr("fill", "none")
        .attr("stroke", LEADER_COLOR)
        .attr("stroke-width", 1.15)
        .attr("stroke-linecap", "round");
    }

    layer.append("circle")
      .attr("cx", dotX).attr("cy", dotY).attr("r", 2.6)
      .attr("fill", LEADER_COLOR);
  };

  drawLeaders();
  window.addEventListener("resize", drawLeaders);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(drawLeaders).observe(container.node());
  }
  for (const img of artistFinds.querySelectorAll("img")) {
    if (!img.complete) img.addEventListener("load", drawLeaders);
  }
}
