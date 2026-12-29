// Q10: Where did the Egyptian collection come from?
// Data: q10_departments.csv, q10_egypt_origin.csv (made by src/acquisitions.py)
//

import {PIGMENTS, INK, roughRect, roughAxis} from "./paint.js";
import {isNarrow} from "./scroll.js";

// Data
const DEPARTMENTS_PATH = "/data/q10_departments.csv";
const ORIGIN_PATH = "/data/q10_egypt_origin.csv";

// Chart size (the height depends on how many rows a view has)
const width = isNarrow ? 340 : 1000;
const rowHeight = isNarrow ? 46 : 26;     // phones: name and count sit above the bar
const margin = isNarrow ? {top: 30, right: 8, bottom: 46, left: 4} : {top: 40, right: 210, bottom: 60, left: 250};

// Inner Dimensions
const w = width - margin.left - margin.right;

// Page text
const CHART_ID = "q10-chart";
const TITLE = "Where did the Egyptian collection come from?";
const QUESTION = "Why is so much of the Egyptian collection on view, and how did the Met acquire it?";

// On view is painted, in storage is hatched
const ON_VIEW_COLOR = PIGMENTS.verdigris;   // the Middle East & North Africa color in Q1 and Q3

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(container.attr("data-title") ?? TITLE);

container.append("p")
  .attr("class", "question")
  .text(container.attr("data-question") ?? QUESTION);

// Buttons
const controls = container.append("div")
  .style("display", "flex")
  .style("justify-content", "center")
  .style("gap", "10px");

const departmentsBtn = controls.append("button")
  .text("All departments")
  .on("click", () => {
    draw(departments, "department");
    setActive(departmentsBtn);
  });

const originBtn = controls.append("button")
  .text("Egyptian Art by origin")
  .on("click", () => {
    draw(origins, "origin");
    setActive(originBtn);
  });

function setActive(btn) {
  controls.selectAll("button")
    .style("font-weight", 400)
    .style("background", null);
  btn.style("font-weight", 700)
    .style("background", "var(--pressed)");
}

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
const departments = await d3.csv(DEPARTMENTS_PATH, d3.autoType);
const origins = await d3.csv(ORIGIN_PATH, d3.autoType);
console.table(departments.slice(0, 10));

// Department to highlight in the first view
const HIGHLIGHT = "Egyptian Art";

// What each origin means, for the tooltip
const ORIGIN_NOTES = {
  "The Met's own excavations": "The Excavation field names the Met's own excavations (\"MMA excavations\")",
  "Other excavators": "The Excavation field names another excavator, such as Petrie, Davis or the Egypt Exploration Fund",
  "No excavation record": "No excavation in the record: gifts, purchases and older collections",
};

// Number formats
const format = d3.format(",");

// Share on view, with "<0.1%" for tiny shares so they don't read as zero
function share(d) {
  const s = d.on_view / d.objects;
  return s > 0 && s < 0.001 ? "<0.1%" : d3.format(".1%")(s);
}

// Draw Function
// kind is the column that names each row: "department" or "origin"
function draw(rows, kind) {
  g.selectAll("*").remove();
  hideTooltip();

  const h = rows.length * rowHeight;
  svg.attr("viewBox", `0 0 ${width} ${h + margin.top + margin.bottom}`);

  // Scales
  const x = d3.scaleLinear()
    .domain([0, d3.max(rows, d => d.objects)])
    .range([0, w])
    .nice();

  const y = d3.scaleBand()
    .domain(rows.map(d => d[kind]))
    .range([0, h])
    .paddingInner(isNarrow ? 0.7 : 0.25)
    .paddingOuter(isNarrow ? 0.55 : 0.25);

  // x axis
  roughAxis(
    g.append("g")
      .attr("class", "axis x-axis")
      .attr("transform", `translate(0,${h})`),
    x, "bottom",
    {ticks: 5, format: d3.format("~s"), gridLength: h}
  );

  g.append("text")
    .attr("class", "axis-label")
    .attr("x", w / 2)
    .attr("y", h + 40)
    .attr("text-anchor", "middle")
    .attr("font-size", 12)
    .text(kind === "department" ? "Objects in the department" : "Egyptian Art objects");

  // Row labels, with Egyptian Art in bold in the departments view
  g.append("g")
    .selectAll("text")
    .data(rows)
    .join("text")
      .attr("x", isNarrow ? 0 : -10)
      .attr("y", d => y(d[kind]) + (isNarrow ? -17 : y.bandwidth() / 2))
      .attr("dy", isNarrow ? null : "0.35em")
      .attr("text-anchor", isNarrow ? "start" : "end")
      .attr("font-size", 11)
      .attr("font-weight", d => kind === "origin" || d[kind] === HIGHLIGHT ? 700 : isNarrow ? 600 : 400)
      .text(d => d[kind]);

  // Bars: painted on view, hatched in storage
  const bars = g.append("g").attr("class", "bars");

  for (const d of rows) {
    const top = y(d[kind]);
    const barHeight = y.bandwidth();
    const onViewWidth = x(d.on_view);
    const totalWidth = x(d.objects);

    if (totalWidth - onViewWidth >= 1) {
      roughRect(bars, onViewWidth, top, totalWidth - onViewWidth, barHeight, {hatch: true});
    }
    if (onViewWidth >= 1) {
      roughRect(bars, 0, top, onViewWidth, barHeight, {fill: ON_VIEW_COLOR});
    }

    // Value label at the end of the bar
    g.append("text")
      .attr("x", isNarrow ? 0 : totalWidth + 8)
      .attr("y", isNarrow ? top - 5 : top + barHeight / 2)
      .attr("dy", isNarrow ? null : "0.35em")
      .attr("font-size", 11)
      .attr("font-weight", kind === "department" && d[kind] === HIGHLIGHT ? 700 : 400)
      .text(`${format(d.on_view)} of ${format(d.objects)} on view (${share(d)})`);

    // Invisible hover target across the whole row
    bars.append("rect")
      .attr("x", -margin.left)
      .attr("y", top - (y.step() - barHeight) / 2)
      .attr("width", width)
      .attr("height", y.step())
      .attr("fill", INK)
      .attr("fill-opacity", 0)
      .on("mouseenter", event => d3.select(event.currentTarget)
        .attr("fill-opacity", 0.05))
      .on("mousemove", event => showTooltip(event,
        `<b>${d[kind]}</b><br>` +
        (kind === "origin" ? `${ORIGIN_NOTES[d.origin]}<br>` : "") +
        `${format(d.objects)} objects, ${format(d.on_view)} on view (<b>${share(d)}</b>)`))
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
}

draw(departments, "department");
setActive(departmentsBtn);
