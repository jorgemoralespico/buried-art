
// Q2: Composition vs World Population
// Data: q2_region_period_vs_population.csv
//

import {diverging, textOn, INK, GRAPHITE, roughRect} from "./paint.js";
import {isNarrow} from "./scroll.js";

// Data
const DATA_PATH = "../data/q2_region_period_vs_population.csv";

// Chart size
// (phones: periods run down and regions across, so every cell stays wide enough to read)
const width = isNarrow ? 340 : 900;
const height = isNarrow ? 520 : 450;
const margin = isNarrow ? {top: 138, right: 2, bottom: 62, left: 76} : {top: 30, right: 20, bottom: 60, left: 180};

// Inner Dimensions
const w = width - margin.left - margin.right;
const h = height - margin.top - margin.bottom;

// Page text
const CHART_ID = "q2-chart";
const TITLE = "Collection vs World Population";
const QUESTION = "Does the collection's composition track with world population through time?";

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
  .attr("viewBox", `0 0 ${width} ${height}`)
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
let data = await d3.csv(DATA_PATH, d3.autoType);
console.table(data.slice(0, 10));

// Data Handling
const region_list = [...new Set(data.map(d => d.region))];
const period_list = [...new Set(data.map(d => d.period))];

// Scales
const x = d3.scaleBand()
  .domain(isNarrow ? region_list : period_list)
  .range([0, w])
  .padding(0.05);
const y = d3.scaleBand()
  .domain(isNarrow ? period_list : region_list)
  .range([0, h])
  .padding(0.05);
const column = d => isNarrow ? d.region : d.period;
const row = d => isNarrow ? d.period : d.region;
const max_ratio = d3.max(data, d => d.ratio);

const color = d3.scaleDivergingLog(diverging)
  .domain([1/10, 1, 10])
  .clamp(true);

// Axes
g.append("g")
  .call(d3.axisLeft(y).tickSize(0).tickFormat(p => p === "Before 1000 BCE" ? "< 1000 BCE" : p))
  .call(g => g.select(".domain").remove())
  .call(g => g.selectAll("text").attr("font-size", 10));

g.append("g")
  .call(d3.axisTop(x)
    .tickSize(0)
    .tickFormat(p => p === "Before 1000 BCE" ? "< 1000 BCE" : p))
  .call(g => g.select(".domain").remove())
  .call(g => g.selectAll("text").attr("font-size", 10))
  .call(g => {
    if (isNarrow) g.selectAll("text").attr("transform", "rotate(-90)").attr("text-anchor", "start")
      .attr("x", 4).attr("y", 0).attr("dy", "0.35em");
  });


// Marks
const cells = g.append("g").attr("class", "cells");
for (const d of data) {
  roughRect(
    cells,
    x(column(d)),
    y(row(d)),
    x.bandwidth(),
    y.bandwidth(),
    d.ratio === 0 ? {hatch: true} : {fill: color(d.ratio) });
}

g.selectAll("text.cell-label")
.data(data)
.join("text")
  .attr("class", "cell-label")
  .attr("x", d => x(column(d)) + x.bandwidth() / 2)
  .attr("y", d => y(row(d)) + y.bandwidth() / 2) 
  .attr("text-anchor", "middle")
  .attr("fill", d => d.ratio === 0 ? INK : textOn(color(d.ratio))) 
  .attr("dominant-baseline", "middle") 
  .attr("font-size", isNarrow ? 8.5 : 12)
  .attr("pointer-events", "none")
  .text(d => d.ratio === 0 ? (isNarrow ? "0" : "0 objects") : d.ratio < 0.01 ? "<0.01×" : d3.format(".2~f")(d.ratio) + "×")

g.selectAll("rect.cell")
  .data(data)
  .join("rect")
    .attr("class", "cell")
    .attr("x", d => x(column(d)))
    .attr("y", d => y(row(d)))
    .attr("width", x.bandwidth())
    .attr("height", y.bandwidth())
    .attr("fill", "transparent")
    .on("mousemove", (event, d) => showTooltip(event,
      `<b>${d.region}</b> | ${d.period}<br>` +
      `${d3.format(",")(d.objects)} objects in collection | ${d3.format(",")(d.expected_objects)} expected based on population<br>` +
      `${d3.format(".1%")(d.met_share)} of the period's objects | ` +
      `${d3.format(".1%")(d.pop_share)} of world population ` +
      `(${d.pop_year < 0 ? -d.pop_year + " BCE" : d.pop_year})<br>` +
      `<b>${d.ratio === 0 ? "0 objects" : d3.format(".2~f")(d.ratio) + "×"}</b> its population share`))
    .on("mouseleave", hideTooltip);

// Legend
const legend_w = 200;
const legend = svg.append("g")
    .attr("transform", `translate(${isNarrow ? 46 : margin.left + w / 2 - legend_w / 2}, ${margin.top + h + 25})`)

const gradient = svg.append("defs")
  .append("linearGradient")
  .attr("id", "legend-gradient");

d3.range(0, 1.01, 0.1).forEach(t => {
  gradient.append("stop")
    .attr("offset", `${t * 100}%`)
    .attr("stop-color", diverging(t)); 
});

roughRect(legend, 
  0, 0, 
  legend_w, 10, 
  {fill: "url(#legend-gradient)"});

 // "0 objects" hatch
roughRect(legend, legend_w + 24, 0, 16, 10, { hatch: true });
legend.append("text")
  .attr("x", legend_w + 46).attr("y", 5).attr("dy", "0.35em")
  .attr("font-size", 9)
  .text("0 objects");

const legendScale = d3.scaleLog()
  .domain([0.1, 10])
  .range([0, legend_w]);

legend.append("g")
  .attr("transform", "translate(0, 10)")
  .call(d3.axisBottom(legendScale)
    .tickValues([0.1, 0.25, 0.5, 1, 2, 4, 10])
    .tickFormat(d => (d === 0.1 ? "≤0.1" : d === 10 ? "≥10" : d) + "×")
    .tickSize(4))
  .call(a => a.select(".domain").remove())
  .call(a => a.selectAll("text").attr("font-size", 9));

legend.append("text")
  .attr("x", legend_w / 2).attr("y", -6)
  .attr("text-anchor", "middle").attr("font-size", 10)
  .text("Share of objects ÷ share of population (1× = proportional)");
