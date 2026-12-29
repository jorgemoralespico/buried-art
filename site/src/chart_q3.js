// Q3: In Collection vs On View
// Data: q3_on_view_region_period.csv

import {regionColor, REGIONS, CATEGORY_COLORS, INK, INK_2, GRAPHITE, roughSvg, stackedLabels} from "./paint.js";
import {isNarrow, onScrub, wipe} from "./scroll.js";

// Data
const DATA_PATH = "/data/q3_on_view_region_period.csv";

// Chart size
const width = isNarrow ? 340 : 900;
const height = isNarrow ? 580 : 560;
const top = 70;            // room for the column titles
const colH = 460;          // height of each column
const colW = isNarrow ? 22 : 36;
const xLeft = isNarrow ? 122 : 240;    // left column
const xRight = isNarrow ? 250 : 620;   // right column
const GAP = 2;             // gap between stacked slices

// Page text
const CHART_ID = "q3-chart";
const TITLE = "In Collection vs On View";
const QUESTION = "Does the Met disproportionately display certain regions or periods?";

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
const rc = roughSvg(svg.node());

// Buttons
const controls = container.insert("div", "svg")
  .style("display", "flex")
  .style("justify-content", "center")
  .style("gap", "10px");

const regionBtn = controls.append("button").text("Region")
  .on("click", () => {
    draw(summarize(data, "region"));
    setActive(regionBtn);
  });

const periodBtn = controls.append("button")
  .text("Time period")
  .on("click", () => {
    draw(summarize(data, "period"));
    setActive(periodBtn);
  });

function setActive(btn) {
  controls.selectAll("button")
    .style("font-weight", 400)
    .style("background", null);
  btn.style("font-weight", 700)
    .style("background", "var(--pressed)");
}
setActive(regionBtn);

// Tooltip
const tooltip = container
  .append("div")
  .attr("class", "tooltip");

function showTooltip(event, html) {
  const box = container.node().getBoundingClientRect();
  tooltip.html(html).style("opacity", 1);
  // flip to the left/top of the cursor near the right/bottom edge
  const tip = tooltip.node().getBoundingClientRect();
  let left = event.clientX - box.left + 12;
  let topPx = event.clientY - box.top + 12;
  if (left + tip.width > box.width) left = event.clientX - box.left - tip.width - 12;
  if (event.clientY + 12 + tip.height > window.innerHeight) topPx = event.clientY - box.top - tip.height - 12;
  tooltip.style("left", `${left}px`).style("top", `${topPx}px`);
}

function hideTooltip() {
  tooltip.style("opacity", 0);
}

// Load Data
const data = await d3.csv(DATA_PATH, d3.autoType);

// Order of the slices, top to bottom
const periodOrder = ["Before 1000 BCE", "1000–1 BCE", "1–500", "500–1000", "1000–1300", "1300–1500",
  "1500–1700", "1700–1800", "1800–1900", "1900–present"];
const regionOrder = REGIONS;

// Color
const periodColor = d3.scaleOrdinal()
  .domain(periodOrder)
  .range([...CATEGORY_COLORS, "#f09da3", "#a569bf"])
  .unknown(GRAPHITE);

const color = name => regionColor.domain().includes(name) ? regionColor(name) : periodColor(name);

// Functions for Interaction
function summarize(data, key) {
  const groups = d3.rollups(
    data,
    rows => ({
      objects: d3.sum(rows, d => d.objects),
      onView: d3.sum(rows, d => d.on_view)}),
    d => d[key]
  );
  const totalObjects = d3.sum(groups, ([, g]) => g.objects);
  const totalOnView = d3.sum(groups, ([, g]) => g.onView);
  const order = key === "region" ? regionOrder : periodOrder;
  const rank = name => order.includes(name) ? order.indexOf(name) : order.length; 

  return groups.map(([name, g]) => ({
    name,
    objects: g.objects,
    onView: g.onView,
    collectionShare: g.objects / totalObjects,
    onViewShare: g.onView / totalOnView,
    rate: g.onView / g.objects
  })).sort((a, b) => rank(a.name) - rank(b.name));
}

// Spread labels apart
function spread(items, minGap = 14) {
  items.sort((a, b) => a.y - b.y);
  for (let pass = 0; pass < 80; pass++) {
    for (let i = 1; i < items.length; i++) {
      const overlap = minGap - (items[i].y - items[i - 1].y);
      if (overlap > 0) { items[i].y += overlap / 2; items[i - 1].y -= overlap / 2; }
    }
  }
  return items;
}

const fmtPct = d3.format(".1%");
const fmtNum = d3.format(",");

// Column titles
function columnTitle(x, title, sub) {
  svg.append("text")
    .attr("x", x + colW / 2).attr("y", top - 34)
    .attr("text-anchor", "middle").attr("font-size", 14).attr("font-weight", 600).attr("fill", INK)
    .text(title);
  svg.append("text")
    .attr("x", x + colW / 2).attr("y", top - 18)
    .attr("text-anchor", "middle").attr("font-size", 11).attr("fill", INK_2)
    .text(sub);
}
columnTitle(xLeft, isNarrow ? "Collection" : "Whole collection", "502,913 objects");
columnTitle(xRight, "On view", "44,805 objects");

const ribbonLayer = svg.append("g");
const columnLayer = svg.append("g");
const labelLayer = svg.append("g");

// Draw Function
function draw(rows) {
  ribbonLayer.selectAll("*").remove();
  columnLayer.selectAll("*").remove();
  labelLayer.selectAll("*").remove();

  // stack the slices
  const scale = d3.scaleLinear([0, 1], [0, colH - GAP * (rows.length - 1)]);
  let yL = top, yR = top;
  for (const d of rows) {
    d.l0 = yL; d.l1 = yL + scale(d.collectionShare); yL = d.l1 + GAP;
    d.r0 = yR; d.r1 = yR + scale(d.onViewShare); yR = d.r1 + GAP;
  }

  // the ribbon that gains the most is highlighted by default
  const star = d3.greatest(rows, d => d.onViewShare - d.collectionShare);
  const restOpacity = d => d === star ? 0.75 : 0.3;

  // ribbons
  const x0 = xLeft + colW, x1 = xRight, mid = (x0 + x1) / 2;
  const ribbonPath = d => `M${x0},${d.l0} C${mid},${d.l0} ${mid},${d.r0} ${x1},${d.r0} ` +
    `L${x1},${d.r1} C${mid},${d.r1} ${mid},${d.l1} ${x0},${d.l1} Z`;

  const ribbons = ribbonLayer.selectAll("g.ribbon")
    .data(rows, d => d.name)
    .join("g")
      .attr("class", "ribbon")
      .attr("opacity", restOpacity);

  ribbons.each(function (d) {
    const group = d3.select(this);
    group.append(() => rc.path(ribbonPath(d), {
      fill: color(d.name), fillStyle: "solid", stroke: "none", roughness: 0.6, seed: 7}));
    // invisible hover target with the same shape
    group.append("path").attr("d", ribbonPath(d)).attr("fill", "transparent");
  });

  // columns: hatched on the left, painted on the right; tiny slices as plain bars
  for (const d of rows) {
    const c = color(d.name);
    const hL = d.l1 - d.l0, hR = d.r1 - d.r0;
    if (hL > 2) columnLayer.append(() => rc.rectangle(xLeft, d.l0, colW, hL, {
      fill: c, fillStyle: "hachure", hachureAngle: -45, hachureGap: 4, fillWeight: 1.2,
      stroke: INK, strokeWidth: 0.8, roughness: 0.8, seed: 3}));
    else columnLayer
      .append("rect")
      .attr("x", xLeft)
      .attr("y", d.l0)
      .attr("width", colW).attr("height", Math.max(hL, 1)).attr("fill", c);
    if (hR > 2) columnLayer.append(() => rc.rectangle(xRight, d.r0, colW, hR, {
      fill: c, fillStyle: "solid", stroke: INK, strokeWidth: 0.8, roughness: 0.8, seed: 5}));
    else columnLayer.append("rect")
      .attr("x", xRight)
      .attr("y", d.r0)
      .attr("width", colW)
      .attr("height", Math.max(hR, 1))
      .attr("fill", c);
  }

  // labels: name + share on the left, share + name on the right
  const left = spread(rows.map(d => ({d, y: (d.l0 + d.l1) / 2})), isNarrow ? 25 : 14);
  labelLayer.selectAll("text.left").data(left).join("text")
    .attr("class", "left")
    .attr("x", xLeft - (isNarrow ? 12 : 22))
    .attr("y", p => p.y + 4)
    .attr("text-anchor", "end")
    .attr("font-size", 12).attr("fill", INK)
    .text(p => isNarrow ? null : `${p.d.name}  ${fmtPct(p.d.collectionShare)}`);
  if (isNarrow) stackedLabels(labelLayer.selectAll("text.left"), p => p.d.name, p => fmtPct(p.d.collectionShare));

  labelLayer.selectAll("line.left-leader").data(left).join("line")
    .attr("class", "left-leader")
    .attr("x1", xLeft - 4).attr("y1", p => (p.d.l0 + p.d.l1) / 2)
    .attr("x2", xLeft - (isNarrow ? 10 : 20)).attr("y2", p => p.y)
    .attr("stroke", GRAPHITE);

  const right = spread(rows.map(d => ({d, y: (d.r0 + d.r1) / 2})));
  labelLayer.selectAll("text.right").data(right).join("text")
    .attr("class", "right")
    .attr("x", xRight + colW + (isNarrow ? 12 : 22)).attr("y", p => p.y + 4)
    .attr("font-size", 12).attr("fill", INK)
    .attr("font-weight", p => p.d === star ? 700 : 400)
    .text(p => isNarrow ? fmtPct(p.d.onViewShare) : `${fmtPct(p.d.onViewShare)}  ${p.d.name}`);

  // leader lines from each slice to its label
  labelLayer.selectAll("line.right-leader").data(right).join("line")
    .attr("class", "right-leader")
    .attr("x1", xRight + colW + 4)
    .attr("y1", p => (p.d.r0 + p.d.r1) / 2)
    .attr("x2", xRight + colW + (isNarrow ? 10 : 20))
    .attr("y2", p => p.y)
    .attr("stroke", GRAPHITE);

  // hover
  ribbons
    .on("mouseenter", (event, d) => ribbons.attr("opacity", r => r === d ? 0.85 : 0.12))
    .on("mousemove", (event, d) => showTooltip(event,
      `<b>${d.name}</b><br>` +
      `${fmtNum(d.onView)} of ${fmtNum(d.objects)} objects on view ` +
      `(<b>${fmtPct(d.rate)}</b>)<br>` +
      `${fmtPct(d.collectionShare)} of the collection | ` +
      `${fmtPct(d.onViewShare)} of what's on view`))
    .on("mouseleave", () => { ribbons.attr("opacity", restOpacity); hideTooltip(); });
}

draw(summarize(data, "region"));

// Scrolling carries the ribbons from the collection across to the galleries; the right-hand
// column appears as they land
const sweep = wipe(ribbonLayer, xLeft + colW, 0, xRight - xLeft - colW, height);
onScrub(svg.node(), t => {
  sweep(Math.min(1, t / 0.85));
  labelLayer.selectAll(".right, .right-leader").attr("opacity", t < 0.85 ? 0 : 1);
}, {to: 0.15});
