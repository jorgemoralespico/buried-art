import {PIGMENTS, roughRect, roughAxis} from "./paint.js";
import {isNarrow} from "./scroll.js";

const DATA_PATH = "../data/q6_gender_by_period.csv";

const width = isNarrow ? 340 : 1000;
const height = isNarrow ? 440 : 450;
const margin = isNarrow ? {top: 12, right: 6, bottom: 150, left: 50} : {top: 20, right: 170, bottom: 60, left: 60};
const w = width - margin.left - margin.right;
const h = height - margin.top - margin.bottom;

// Page text
const CHART_ID = "q6-chart";
const TITLE = "Gender representation over time";
const QUESTION = "How does the representation of artists vary by gender across the collection? Has the representation of artists of different genders changed across different periods?";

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
  tooltip
    .html(html)
    .style("opacity", 1)
    .style("left", `${event.clientX - box.left + 12}px`)
    .style("top", `${event.clientY - box.top + 12}px`);
}

function hideTooltip() {
  tooltip.style("opacity", 0);
}

// Load Data
let data = await d3.csv(DATA_PATH, d3.autoType);
data = data.map(d => ({
    ...d,
    period: d.period.replace(/–/g, "-"),
    female: d.female_objects,                        // at least one woman credited
    non_female: d.with_artist - d.female_objects,    // artist listed, no woman credited
    no_gender: d.objects - d.with_artist,            // no artist listed
}));
console.table(data.slice(0, 10))

// Data Handling
const x_field = "period"

// hardcoded here because there is an order
// not including "Unknown"
const PERIOD_VALUES = ["Before 1000 BCE", "1000-1 BCE", "1-500", "500-1000", "1000-1300", "1300-1500", "1500-1700", "1700-1800", "1800-1900", "1900-present"]

const period_totals  = d3.rollups(data, 
    v => d3.sum(v, d => d.objects), d => d.period
  ).map(([period, objects]) => ({ period, objects }));


// stacked bottom -> top
const GENDER_VALUES = ["female", "non_female", "no_gender"];
const GENDER_LABELS = {female: "Female", non_female: "Non-female", no_gender: "No artist specified"};

// [
//   [[y0, y1], [y0, y1]...]  per gender group, each bar normalized to 100%
// ]
const series = d3.stack()
  .keys(GENDER_VALUES)
  .value(([, row], key) => row[key])
  .offset(d3.stackOffsetExpand)
  (d3.index(
    data.filter(d => PERIOD_VALUES.includes(d[x_field])),   // drop periods not on the x axis ("Unknown")
    d => d[x_field]));

// Scales
const x = d3.scaleBand()
  .domain(PERIOD_VALUES)
  .range([0, w])
  .padding(0.05)
const y = d3.scaleLinear()
  .domain([0, 1])
  .range([h, 0])

const color = d3.scaleOrdinal()
  .domain(["female", "non_female"])
  .range([PIGMENTS.vermilion, PIGMENTS.ultramarine]);

// "No artist specified" hatches
const style = key => key === "no_gender" ? {hatch: true} : {fill: color(key)};

// y axis
roughAxis(
  g.append("g")
    .attr("class", "axis y-axis"),
  y, "left",
  {ticks: 5, format: d3.format(".0%"), gridLength: w}
);

g.append("text")
  .attr("class", "axis-label")
  .attr("transform", "rotate(-90)")
  .attr("x", -h / 2)
  .attr("y", -40)
  .attr("text-anchor", "middle")
  .attr("font-size", 12)
  .text("Share of objects");

// x axis
roughAxis(
  g.append("g")
    .attr("class", "axis x-axis")
    .attr("transform", `translate(0,${h})`),
  x, "bottom"
);
if (isNarrow) g.selectAll(".x-axis text")
  .attr("transform", "translate(-4,4) rotate(-45)")
  .attr("text-anchor", "end");

g.append("text")
  .attr("class", "axis-label")
  .attr("x", w / 2)
  .attr("y", h + (isNarrow ? 86 : 40))
  .attr("text-anchor", "middle")
  .attr("font-size", 12)
  .text("Period");

// One object per segment
const segments = series.flatMap(s => s.map(d => ({
  key: s.key,
  period: d.data[0],
  y0: d[0],
  y1: d[1],
  count: d.data[1][s.key],
})));

const bars = g.append("g").attr("class", "bars");

for (const d of segments) {
  const barHeight = y(d.y0) - y(d.y1);
  if (barHeight < 1) continue;

  roughRect(bars, x(d.period), y(d.y1), x.bandwidth(), barHeight, style(d.key));

  bars.append("rect")
    .attr("x", x(d.period))
    .attr("y", y(d.y1))
    .attr("width", x.bandwidth())
    .attr("height", barHeight)
    .attr("fill", "transparent")
    .on("mousemove", event => showTooltip(event,
      `<b>${GENDER_LABELS[d.key]}</b>: ${d.period}<br>` +
      `${d3.format(".1%")(d.y1 - d.y0)} (${d3.format(",")(d.count)} objects)`))
    .on("mouseleave", hideTooltip);
}
// Legend
const legend_swatch = 10;
const legend_row = 18;

const legend = g.append("g")
  .attr("class", "legend")
  .attr("transform", isNarrow ? `translate(${-margin.left + 4}, ${h + 112})` : `translate(${w + 16}, 0)`);

legend.append("text")
  .attr("y", 0)
  .attr("font-size", 11)
  .attr("font-weight", 600)
  .text("Artist gender");

const legendItem = legend.selectAll("g.legend-item")
  .data(GENDER_VALUES.slice().reverse())
  .join("g")
    .attr("class", "legend-item")
    .attr("transform", (d, i) => isNarrow ? `translate(${[0, 130, 220][i]}, 12)` : `translate(0, ${12 + i * legend_row})`);

legendItem.each(function (key) {
  roughRect(d3.select(this), 
  0, 0, 
  legend_swatch, legend_swatch, 
  style(key));
});

legendItem.append("text")
  .attr("x", legend_swatch + 6)
  .attr("y", legend_swatch / 2)
  .attr("dy", "0.35em")
  .attr("font-size", 10)
  .text(d => GENDER_LABELS[d]);

// Counts as a table for easier comparison
const countSection = container.append("div").attr("class", "q6-counts");
countSection.append("h3").text("Object counts by period");

const table = countSection.append("table");
const headers = ["Period", "Female", "Non-female", "No artist specified"];

table.append("thead")
  .append("tr")
  .selectAll("th")
  .data(headers)
  .join("th")
  .text(d => d);

const rows = table.append("tbody")
  .selectAll("tr")
  .data(data.filter(d => PERIOD_VALUES.includes(d.period)))
  .join("tr");

rows.selectAll("td")
  .data(d => [d.period, d.female, d.non_female, d.no_gender])
  .join("td")
  .text(d => typeof d === "number" ? d3.format(",")(d) : d);
