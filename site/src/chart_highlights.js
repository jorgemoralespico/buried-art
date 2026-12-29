// Highlights: are the Met's highlights on view?
// Data: highlights.csv (made by src/highlights.py)
//

import {PIGMENTS, INK, roughRect, roughAxis} from "./paint.js";
import {isNarrow} from "./scroll.js";

// Data
const DATA_PATH = "../data/highlights.csv";

// Chart size
const width = isNarrow ? 340 : 1000;
const rowHeight = isNarrow ? 46 : 26;     // phones: name and count sit above the bar
const margin = isNarrow ? {top: 30, right: 14, bottom: 46, left: 10} : {top: 40, right: 230, bottom: 60, left: 250};

// Inner Dimensions
const w = width - margin.left - margin.right;

// Page text
const CHART_ID = "highlights-chart";
const TITLE = "Highlights: how many are on view?";
const QUESTION = "The Met features about 2,280 objects as highlights. How many of them can visitors actually see?";

// On view is painted, in storage is hatched
const ON_VIEW_COLOR = PIGMENTS.ochre;       // each new bar chart has its own pigment

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(container.attr("data-title") ?? TITLE);

container.append("p")
  .attr("class", "question")
  .text(container.attr("data-question") ?? QUESTION);

// SVG
const svg = container
  .append("svg")
  .classed("fits", isNarrow);

const g = svg.append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

// Tooltip
const tooltip = container
  .append("div")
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

// Load Data
const departments = await d3.csv(DATA_PATH, d3.autoType);
console.table(departments.slice(0, 10));

// Number formats
const format = d3.format(",");
const share = d => d.on_view / d.objects;

// Sort by the share on view, highest first, so the split between departments is easy to see
const rows = departments.slice().sort((a, b) => d3.descending(share(a), share(b)));

// Each bar is a department's highlights as 100%
const h = rows.length * rowHeight;
svg.attr("viewBox", `0 0 ${width} ${h + margin.top + margin.bottom}`);

// Scales
const x = d3.scaleLinear()
  .domain([0, 1])
  .range([0, w]);

const y = d3.scaleBand()
  .domain(rows.map(d => d.department))
  .range([0, h])
  .paddingInner(isNarrow ? 0.7 : 0.25)
  .paddingOuter(isNarrow ? 0.55 : 0.25);

// x axis
roughAxis(
  g.append("g")
    .attr("class", "axis x-axis")
    .attr("transform", `translate(0,${h})`),
  x, "bottom",
  {ticks: 5, format: d3.format(".0%"), gridLength: h}
);

g.append("text")
  .attr("class", "axis-label")
  .attr("x", w / 2)
  .attr("y", h + 40)
  .attr("text-anchor", "middle")
  .attr("font-size", 12)
  .text("Share of the department's highlights on view");

// Row labels
g.append("g")
  .selectAll("text")
  .data(rows)
  .join("text")
    .attr("x", isNarrow ? 0 : -10)
    .attr("y", d => y(d.department) + (isNarrow ? -17 : y.bandwidth() / 2))
    .attr("dy", isNarrow ? null : "0.35em")
    .attr("text-anchor", isNarrow ? "start" : "end")
    .attr("font-size", 11)
    .attr("font-weight", isNarrow ? 600 : null)
    .text(d => d.department);

// Bars: painted on view, hatched in storage
const bars = g.append("g").attr("class", "bars");

for (const d of rows) {
  const top = y(d.department);
  const barHeight = y.bandwidth();
  const onViewWidth = x(share(d));

  if (w - onViewWidth >= 1) {
    roughRect(bars, onViewWidth, top, w - onViewWidth, barHeight, {hatch: true});
  }
  if (onViewWidth >= 1) {
    roughRect(bars, 0, top, onViewWidth, barHeight, {fill: ON_VIEW_COLOR});
  }

  // Value label after the bar
  g.append("text")
    .attr("x", isNarrow ? 0 : w + 8)
    .attr("y", isNarrow ? top - 5 : top + barHeight / 2)
    .attr("dy", isNarrow ? null : "0.35em")
    .attr("font-size", 11)
    .text(`${format(d.on_view)} of ${format(d.objects)} on view (${d3.format(".1%")(share(d))})`);

  // Invisible hover target
  bars.append("rect")
    .attr("x", -margin.left)
    .attr("y", top - (y.step() - barHeight) / 2)
    .attr("width", width)
    .attr("height", y.step())
    .attr("fill", INK)
    .attr("fill-opacity", 0)
    .on("mouseenter", event => d3.select(event.currentTarget).attr("fill-opacity", 0.05))
    .on("mousemove", event => showTooltip(event,
      `<b>${d.department}</b><br>` +
      `${format(d.objects)} highlights, ${format(d.on_view)} on view (<b>${d3.format(".1%")(share(d))}</b>)`))
    .on("mouseleave", event => {
      d3.select(event.currentTarget).attr("fill-opacity", 0);
      hideTooltip();
    });
}

// Legend
const legend_swatch = 10;

const legend = g.append("g")
  .attr("class", "legend")
  .attr("transform", `translate(0, ${-margin.top + 8})`);

const legendItem = legend.selectAll("g.legend-item")
  .data([
    {label: "On view", style: {fill: ON_VIEW_COLOR}},
    {label: "In storage", style: {hatch: true}},
  ])
  .join("g")
    .attr("class", "legend-item")
    .attr("transform", (d, i) => `translate(${i * 100}, 0)`);

legendItem.each(function (d) {
  roughRect(d3.select(this), 0, 0, legend_swatch * 1.6, legend_swatch, d.style);
});

legendItem.append("text")
  .attr("x", legend_swatch * 1.6 + 6)
  .attr("y", legend_swatch / 2)
  .attr("dy", "0.35em")
  .attr("font-size", 10)
  .text(d => d.label);
