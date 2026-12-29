// Q11: How Egyptian Art on view was acquired
// Data: q11_acquisition.csv, q11_mma_seasons.csv
//

import {PIGMENTS, INK, INK_2, GRAPHITE, roughRect, roughLine, roughAxis, roughArc} from "./paint.js";
import {isNarrow, onScrub, traceDown, phase, easeInOut} from "./scroll.js";

// Data
const GROUPS_PATH = "/data/q11_acquisition.csv";
const SEASONS_PATH = "/data/q11_mma_seasons.csv";

// Chart size
const width = isNarrow ? 340 : 900;
const pieHeight = isNarrow ? 380 : 460;
const seasonHeight = isNarrow ? 300 : 380;
const margin = isNarrow ? {top: 34, right: 4, bottom: 44, left: 38} : {top: 50, right: 20, bottom: 50, left: 60};

// Inner Dimensions
const w = width - margin.left - margin.right;

// Page text
const CHART_ID = "q11-chart";
const TITLE = "How Egyptian Art on view was acquired";
const QUESTION = "How did the Egyptian objects on view come to the Met: its own excavations, other digs, purchases or donations?";

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(container.attr("data-title") ?? TITLE);

container.append("p")
  .attr("class", "question")
  .text(container.attr("data-question") ?? QUESTION);

// Group colors: verdigris matches Middle East & North Africa in the other charts
const groupColor = d3.scaleOrdinal()
  .domain(["MMA excavations", "Excavated by others", "Purchased", "Donated", "Other"])
  .range([PIGMENTS.verdigris, PIGMENTS.ochre, PIGMENTS.ultramarine, PIGMENTS.madder, GRAPHITE]);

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

const fmt = d3.format(",");
const pct = d3.format(".1%");

// Load Data
const [groups, seasons] = await Promise.all([
  d3.csv(GROUPS_PATH, d3.autoType),
  d3.csv(SEASONS_PATH, d3.autoType),
]);


// Part 1: pie of the Egyptian Art objects on view, by how they were acquired
const totalOnView = d3.sum(groups, d => d.onView);
container.append("h3").text(`The ${fmt(totalOnView)} Egyptian Art objects on view`);

const pieSvg = container
  .append("svg")
  .attr("viewBox", `0 0 ${width} ${pieHeight}`)
  .classed("fits", isNarrow);

const radius = isNarrow ? 118 : 150;
const pieG = pieSvg.append("g")
  .attr("transform", `translate(${width / 2},${isNarrow ? radius + 6 : pieHeight / 2})`);

const pie = d3.pie()
  .value(d => d.onView)
  .sort(null);

const slices = pie(groups);

// Labels sit just outside the slice's middle angle
const arcLabel = d3.arc()
  .innerRadius(radius + 30)
  .outerRadius(radius + 30);

const arcEdge = d3.arc()
  .innerRadius(radius + 4)
  .outerRadius(radius + 4);

const wedges = pieG.selectAll("g.slice")
  .data(slices)
  .join("g")
    .attr("class", "slice");

// hand-drawn slices
wedges.each(function (d) {
  roughArc(d3.select(this), 0, 0, radius,
    d.startAngle, d.endAngle,
    {fill: groupColor(d.data.group)});
});

// invisible hit area so the whole slice triggers the tooltip
wedges.append("path")
  .attr("d", d3.arc().innerRadius(0).outerRadius(radius))
  .attr("fill", "transparent");

wedges
  .on("mousemove", (event, d) => showTooltip(event,
    `<b>${d.data.group}</b><br>` +
    `${fmt(d.data.onView)} objects on view (<b>${pct(d.data.onView / totalOnView)}</b> of Egyptian Art on view)`))
  .on("mouseleave", hideTooltip);

// Leader lines and labels
if (!isNarrow) wedges.each(function (d) {
  const [x1, y1] = arcEdge.centroid(d);
  const [x2, y2] = arcLabel.centroid(d);
  roughLine(d3.select(this), x1, y1, x2, y2);
});

const labels = wedges.append("text")
  .attr("transform", (d, i) => {
    if (isNarrow) return `translate(${-width / 2 + 4},${radius + 34 + i * 20})`;   // a list under the pie
    const [lx, ly] = arcLabel.centroid(d);
    return `translate(${lx + (lx < 0 ? -6 : 6)},${ly - 10})`;
  })
  .attr("text-anchor", d => isNarrow ? "start" : (arcLabel.centroid(d)[0] < 0 ? "end" : "start"));

labels.append("tspan")
  .attr("x", 0)
  .attr("font-size", 13)
  .attr("font-weight", 600)
  .attr("fill", d => groupColor(d.data.group))
  .text(d => `${d.data.group} ${pct(d.data.onView / totalOnView)}`);

labels.append("tspan")
  .attr("x", isNarrow ? null : 0)
  .attr("dx", isNarrow ? 8 : null)
  .attr("dy", isNarrow ? 0 : 16)
  .attr("font-size", 11)
  .attr("fill", INK_2)
  .text(d => `${fmt(d.data.onView)} objects${isNarrow ? "" : " on view"}`);

// Part 2: Met excavation finds by field season
container.append("h3").text("Objects from the Met's own excavations, by field season");

const seasonSvg = container
  .append("svg")
  .attr("viewBox", `0 0 ${width} ${seasonHeight}`)
  .classed("fits", isNarrow);

const sg = seasonSvg.append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

const sh = seasonHeight - margin.top - margin.bottom;

const xYear = d3.scaleBand()
  .domain(seasons.map(d => d.year))
  .range([0, w])
  .padding(0.15);

const yCount = d3.scaleLinear()
  .domain([0, d3.max(seasons, d => d.objects)])
  .range([sh, 0])
  .nice();

// Axes
roughAxis(sg.append("g").attr("class", "axis"), yCount, "left", {format: fmt, gridLength: w});

sg.append("g")
  .attr("class", "axis")
  .attr("transform", `translate(0,${sh})`)
  .call(d3.axisBottom(xYear)
    .tickSize(0)
    .tickPadding(8)
    .tickValues(xYear.domain().filter(year => year % (isNarrow ? 10 : 5) === 0)))
  .call(a => a.select(".domain").remove());

roughLine(sg, 0, sh, w, sh, {color: INK});

sg.append("text")
  .attr("x", -margin.left + 4)
  .attr("y", -20)
  .attr("font-size", 11)
  .attr("fill", INK_2)
  .text("Objects");

sg.append("text")
  .attr("x", w / 2)
  .attr("y", sh + 40)
  .attr("text-anchor", "middle")
  .attr("font-size", 11)
  .attr("fill", INK_2)
  // .text("Start year of field season (e.g. the 1920–21 season counts as 1920)");
  .text("Start year of field season");

const seasonBars = sg.selectAll("g.season")
  .data(seasons.filter(d => d.objects > 0))
  .join("g")
    .attr("class", "season");

// hand-drawn bars: solid = on view, hatched = not on view on top
seasonBars.each(function (d) {
  const group = d3.select(this);
  const yOnView = yCount(d.onView);

  roughRect(group,
    xYear(d.year), yOnView,
    xYear.bandwidth(), sh - yOnView,
    {fill: PIGMENTS.verdigris});

  if (d.objects > d.onView) {
    roughRect(group,
      xYear(d.year), yCount(d.objects),
      xYear.bandwidth(), yOnView - yCount(d.objects),
      {hatch: true});
  }
});

// Scrolling digs the finds up season by season, 1906 to 1936
const digs = seasonBars.nodes().map(node => {
  const dig = d3.select(node).append("g");
  dig.selectAll(function () { return [...node.children].filter(c => c !== dig.node()); })
    .each(function () { dig.node().append(this); });
  return dig;
});
onScrub(seasonSvg.node(), t => {
  digs.forEach((dig, i) => {
    const start = i / digs.length * 0.75;
    const up = easeInOut(phase(t, start, start + 0.25));
    dig.attr("transform", up < 1 ? `translate(0,${sh * (1 - up)}) scale(1,${up})` : null);
  });
}, {from: 0.8, to: 0.2});

seasonBars.append("rect")
  .attr("x", d => xYear(d.year))
  .attr("y", 0)
  .attr("width", xYear.bandwidth())
  .attr("height", sh)
  .attr("fill", "transparent");

seasonBars
  .on("mousemove", (event, d) => showTooltip(event,
    `<b>${d.year} season</b><br>` +
    `${fmt(d.objects)} objects<br>` +
    `${fmt(d.onView)} on view (${pct(d.onView / d.objects)})`))
  .on("mouseleave", hideTooltip);

// Annotate the biggest season
const peak = seasons.reduce((a, b) => (b.objects > a.objects ? b : a));
sg.append("text")
  .attr("x", xYear(peak.year) + xYear.bandwidth() + 6)
  .attr("y", yCount(peak.objects) + 10)
  .attr("font-size", 11)
  .attr("fill", INK)
  .text(`${peak.year}: ${fmt(peak.objects)} objects`);

const dated = d3.sum(seasons, d => d.objects);
const mma = groups.find(d => d.group === "MMA excavations").objects;
// container.append("p")
//   .attr("class", "question")
//   .text(`${fmt(mma - dated)} MMA-excavated objects list no season year and are not shown.`);

// Optional leader lines from field-season bars down to example photos (used on the story page)
const finds = container.node().querySelector(".find-row[data-season-finds]");
if (finds) {
  container.node().append(finds);
  const layer = container.append("svg").attr("class", "season-leaders");
  traceDown(layer);
  const LEADER_COLOR = "#9a9082";
  const drawLeaders = () => {
    layer.selectAll("*").remove();
    const lb = layer.node().getBoundingClientRect();
    const sb = seasonSvg.node().getBoundingClientRect();
    if (!lb.width || !sb.width) return;
    const unit = sb.width / width;
    layer.attr("viewBox", `0 0 ${lb.width} ${lb.height}`);
    for (const fig of finds.querySelectorAll("figure[data-year]")) {
      const d = seasons.find(r => r.year === +fig.dataset.year);
      if (!d) continue;
      const img = fig.querySelector("img");
      if (!img) continue;
      const bx = sb.left - lb.left + (margin.left + xYear(d.year) + xYear.bandwidth() / 2) * unit;
      const by = sb.top - lb.top + (margin.top + yCount(d.objects / 2)) * unit;
      const fb = img.getBoundingClientRect();
      const fx = fb.left - lb.left + fb.width / 2;
      const fy = fb.top - lb.top - 6;
      layer.append("line")
        .attr("x1", bx).attr("y1", by)
        .attr("x2", fx).attr("y2", fy)
        .attr("stroke", LEADER_COLOR)
        .attr("stroke-width", 1.15)
        .attr("stroke-linecap", "round");
      layer.append("circle")
        .attr("cx", bx).attr("cy", by).attr("r", 2.6)
        .attr("fill", LEADER_COLOR);
    }
  };
  drawLeaders();
  window.addEventListener("resize", drawLeaders);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(drawLeaders).observe(container.node());
  }
  for (const img of finds.querySelectorAll("img")) {
    if (!img.complete) img.addEventListener("load", drawLeaders);
  }
}
