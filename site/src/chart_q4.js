// Q4: Color and Light On Display
// Data: q4_paintings_color.csv

import {INK, INK_2, roughLine, roughAxis} from "./paint.js";
import {isNarrow} from "./scroll.js";

// Data
const DATA_PATH = "../data/q4_paintings_color.csv";

// Chart size
const width = isNarrow ? 340 : 900;
const height = isNarrow ? 700 : 450;     // phones: one plot above the other
const margin = isNarrow ? {top: 30, right: 8, bottom: 44, left: 40} : {top: 30, right: 20, bottom: 60, left: 180};

// Inner Dimensions
const w = width - margin.left - margin.right;
const h = height - margin.top - margin.bottom;

// Page text
const CHART_ID = "q4-chart"; 
const TITLE = "Color of Displayed Paintings";
const QUESTION = "Do the European paintings on view look different from those not on view?";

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

const gap = isNarrow ? 80 : 50;
const panelW = isNarrow ? w : (w - gap) / 2;
const panelH = isNarrow ? (h - gap) / 2 : h;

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
const paintings = await d3.json("../data/paintings_color.json");
const imgById = new Map(paintings.map(p => [p.id, p.img]));
data.forEach(d => d.img = imgById.get(d.id));

const ViewStatus = [
  {label: "Not on view", rows: data.filter(d => d.on_view === "False")},
  {label: "On view", rows: data.filter(d => d.on_view === "True")}
];

// Scales
const x = d3.scaleLinear()
  .domain([0, 100]).nice()
  .range([0, panelW]);

const y = d3.scaleLinear()
  .domain([0, 100]).nice()
  .range([panelH, 0]);


// Plot Drawings side by side
ViewStatus.forEach((group, i) => {
  const panel = g.append("g")
    .attr("transform", isNarrow ? `translate(0, ${i * (panelH + gap)})` : `translate(${i * (panelW + gap)}, 0)`);

  // Titles
  panel.append("text")
    .attr("y", -10)
    .attr("font-weight", 600)
    .text(`${group.label} (${group.rows.length} paintings)`);

  // Axes
 roughAxis(
    panel.append("g")
      .attr("class", "axis")
      .attr("transform", `translate(0,${panelH})`),
    x, "bottom",
    {ticks: 5}
  );
  panel.append('text')
    .attr("x", panelW/2)
    .attr("y", panelH+35)
    .attr("text-anchor", "middle")
    .attr("font-size", 10)
    .attr("font-weight", 300)
    .text('Colorfulness');

  roughAxis(
    panel.append("g")
      .attr("class", "axis"),
    y, "left",
    {ticks: 5}
  );
  panel.append('text')
    .attr("transform", "rotate(-90)")
    .attr("x", -(panelH/ 2))
    .attr("y", -30)
    .attr("text-anchor", "middle")
    .attr("font-size", 10)
    .attr("font-weight", 300)
    .text('Lightness');

  // Dots
  panel.selectAll("circle")
    .data(group.rows)
    .join("circle")
      .attr("cx", d => x(d.colorfulness))
      .attr("cy", d => y(d.lightness))
      .attr("r", 3.5)
      .attr("fill", d => d.hex)
      .attr("opacity", 0.5)
      .on("mousemove", (event, d) => showTooltip(event,
   `<img src="${d.img}" alt="" width="160" height="160" style="display:block; object-fit:contain; margin-bottom:6px;">` +
        `<b>${d.title}</b><br>${d.artist ?? "Unknown artist"}<br>` +
        `lightness ${d.lightness} · colorfulness ${d.colorfulness}`))
      .on("mouseleave", hideTooltip);
  
  // Median lines
    const medX = d3.median(group.rows, d => d.colorfulness);
    const medY = d3.median(group.rows, d => d.lightness);

    roughLine(panel, 
      x(medX), 0, 
      x(medX), panelH, 
      {color: INK})
      .attr("stroke-dasharray", "4 3");

    panel.append("text")
      .attr("x", x(medX) + 4)         
      .attr("y", 10)
      .attr("font-size", 9)
      .attr("fill", "#555")
      .text(`Median colorfulness = ${d3.format(".1f")(medX)}`);

    roughLine(panel, 
      0, y(medY), 
      panelW, y(medY), 
      {color: INK})
      .attr("stroke-dasharray", "4 3");

    panel.append("text")
      .attr("x", panelW - 4)
      .attr("y", y(medY) - 4) 
      .attr("text-anchor", "end")
      .attr("font-size", 9)
      .attr("fill", "#555")
      .text(`Median lightness = ${d3.format(".1f")(medY)}`);
    
});

