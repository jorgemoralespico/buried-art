// Q5: Composition by artist
// Data: q5_artists.csv

import {CATEGORY_COLORS, GRAPHITE, INK, textOn, roughRect} from "./paint.js";
import {isNarrow} from "./scroll.js";
const DATA_PATH = "../data/q5_artists.csv";

// Specify the chart's dimensions.
const width = isNarrow ? 340 : 1000;
const height = isNarrow ? 900 : 560;

// Number of artists with their own tile
const TOP_N = 50;

// On view/In Collection views
const VIEWS = [
  {field: "on_view", label: "On view", noun: "objects on view"},
  {field: "in_collection", label: "Whole collection", noun: "objects in the collection"},
];

// Page text
const CHART_ID = "q5-chart";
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

// Top N artists vs all others
function topArtists(view) {
  const ranked = data
      .filter(d => d[view.field] > 0)
      .sort((a, b) => d3.descending(a[view.field], b[view.field]));
  const topN = ranked.slice(0, TOP_N);
  const rest = ranked.slice(TOP_N);
  const other = {
    artist: `${format(rest.length)} other artists`,
    other: true,
    on_view: d3.sum(rest, d => d.on_view),
    in_collection: d3.sum(rest, d => d.in_collection),
  };
  return {
    topN,
    tiles: [...topN, other],
    total: d3.sum(ranked, d => d[view.field]),
    topTotal: d3.sum(topN, d => d[view.field]),
    artists: ranked.length,
  };
}

// Department color scale
const onViewTop = topArtists(VIEWS[0]).topN;
const collectionTop = topArtists(VIEWS[1]).topN;
const tileCounts = d3.rollup([...onViewTop, ...collectionTop], v => v.length, d => d.department);
const departments = [...tileCounts.keys()].sort((a, b) => tileCounts.get(b) - tileCounts.get(a));
const DEPT_COLORS = [...CATEGORY_COLORS, "#f09da3", "#a569bf"]; 
const color = d3.scaleOrdinal(departments.slice(0, DEPT_COLORS.length), DEPT_COLORS).unknown(GRAPHITE);
const textColor = d => d.other ? INK : textOn(color(d.department));

// Button for On view vs In Collection
const controls = container.append("div")
    .style("display", "flex")
    .style("flex-wrap", "wrap")
    .style("justify-content", "center")
    .style("gap", "10px")
    .style("margin-bottom", "8px");

controls.selectAll("button.view")
  .data(VIEWS)
  .join("button")
    .attr("class", "view")
    .text(v => v.label)
    .on("click", (event, v) => draw(v));

function setActive(view) {
  controls.selectAll("button.view")
      .style("font-weight", v => v === view ? 700 : 400)
      .style("background", v => v === view ? "var(--pressed)" : null);
}

// Button for Other Artists
let showOther = false;
let currentView = VIEWS[0];

const otherButton = controls.append("button")
    .style("margin-left", isNarrow ? null : "20px")
    .on("click", () => {
      showOther = !showOther;
      draw(currentView);
    });

// Summary line
const summary = container.append("p")
    .style("text-align", "center")
    .style("margin", "0 0 8px")
    .style("font-size", "14px");

// SVG
const svg = container.append("svg")
    .attr("viewBox", [0, 0, width, height])
    .classed("fits", isNarrow)
    .attr("style", `max-width: 100%; height: auto; font: ${isNarrow ? 9.5 : 11}px sans-serif;`);

// Legend
const legend = container.append("div")
    .style("display", "flex")
    .style("flex-wrap", "wrap")
    .style("gap", "6px 16px")
    .style("justify-content", "center")
    .style("font-size", "12px")
    .style("margin-top", "8px");

const legendItem = legend.selectAll("span.legend-item")
  .data([...departments.slice(0, DEPT_COLORS.length), "Other departments"])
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

// Draw views
function draw(view) {
  currentView = view;
  setActive(view);
  otherButton.text(showOther ? "Hide other artists" : "Show other artists");
  svg.selectAll("*").remove();

  const {topN, tiles, total, topTotal, artists} = topArtists(view);

  summary.text(`${format(total)} ${view.noun} credit ${format(artists)} named artists. ` +
               `The top ${TOP_N} account for ${percent(topTotal / total)}` +
               (showOther ? "; everyone else is the gray tile." : ". Showing only those artists."));

  // Compute the layout
  const root = d3.treemap()
      .tile(d3.treemapSquarify)
      .size([width, height])
      .paddingInner(2)
      .round(true)
    (d3.hierarchy({children: showOther ? tiles : topN})
      .sum(d => d[view.field] ?? 0)
      .sort((a, b) => b.value - a.value));

// Drawn tiles at absolute positions so each one gets its own wobble
  const tileLayer = svg.append("g");
  for (const d of root.leaves()) {
    roughRect(tileLayer, d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0,
      d.data.other ? { hatch: true } : { fill: color(d.data.department) });
  }

  // Add a cell for each leaf of the hierarchy
  const leaf = svg.append("g")
    .selectAll("g")
    .data(root.leaves())
    .join("g")
      .attr("transform", d => `translate(${d.x0},${d.y0})`);

  // Append a color rectangle + tooltip
  leaf.append("rect")
      .attr("fill", "transparent")
      .attr("width", d => d.x1 - d.x0)
      .attr("height", d => d.y1 - d.y0)
      .on("mousemove", (event, d) => showTooltip(event, tooltipHtml(d.data, view, total)))
      .on("mouseleave", hideTooltip);

  // Append a clipPath to ensure text does not overflow
  leaf.append("clipPath")
      .attr("id", (d, i) => (d.clipId = `q5-clip-${i}`))
    .append("rect")
      .attr("width", d => d.x1 - d.x0)
      .attr("height", d => d.y1 - d.y0);

  // Append text
  leaf.append("text")
      .attr("clip-path", d => `url(#${d.clipId})`)
      .attr("pointer-events", "none")
      .attr("fill", d => textColor(d.data))
    .selectAll("tspan")
    .data(d => wrapLabel(d.data.artist, d.x1 - d.x0)
        .concat(`${format(d.value)} (${percent(d.value / total)})`))
    .join("tspan")
      .attr("x", 4)
      .attr("y", (d, i, nodes) => `${(i === nodes.length - 1) * 0.3 + 1.2 + i * 1.05}em`)
      .attr("font-weight", (d, i, nodes) => i === nodes.length - 1 ? null : 600)
      .attr("fill-opacity", (d, i, nodes) => i === nodes.length - 1 ? 0.8 : null)
      .text(d => d);
}

// Tooltip
function tooltipHtml(d, view, total) {
  if (d.other) {
    return `<b>${d.artist}</b><br>` +
      `${format(d[view.field])} ${view.noun} (${percent(d[view.field] / total)})`;
  }
  return `<b>${d.artist}</b><br>${d.department}<br>` +
    `${format(d.on_view)} on view of ${format(d.in_collection)} in the collection ` +
    `(${percent(d.on_view / d.in_collection)})<br>` +
    `${percent(d[view.field] / total)} of all ${view.noun}`;
}

draw(VIEWS[0]);
