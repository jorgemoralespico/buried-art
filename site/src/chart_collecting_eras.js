// Collecting Eras: How the Met's acquisition strategy shifted (1870s-2020s)
// Data: collecting_eras.csv (made by src/collecting_eras.py)

import {PIGMENTS, INK, INK_2, GRAPHITE, roughRect, roughAxis, roughLine} from "./paint.js";

const DATA_PATH = "/data/collecting_eras.csv";

const width = 960;
const height = 500;
const margin = {top: 86, right: 64, bottom: 72, left: 62};
const w = width - margin.left - margin.right;
const h = height - margin.top - margin.bottom;

const CHART_ID = "collecting-eras-chart";
const TITLE = "Collecting Eras: Acquisitions by Decade (1870s–2020s)";
const QUESTION = "When did the Met acquire what is on view today, and how did its collecting strategy change?";

const ON_VIEW_COLOR = PIGMENTS.verdigris;
const RATE_COLOR = PIGMENTS.vermilion;
const CALLOUT_COLOR = "#9a9082";

const METHOD_ORDER = ["MMA excavations", "Purchase", "Gift", "Bequest", "Other"];
const METHOD_COLORS = {
  "MMA excavations": PIGMENTS.ochre,
  "Purchase": PIGMENTS.ultramarine,
  "Gift": PIGMENTS.madder,
  "Bequest": PIGMENTS.verdigris,
  "Other": GRAPHITE,
};

// Landmark single-year spikes mapped to their decade
const CALLOUTS = [
  {decade: 1910, label: "1917 Morgan & Egypt", lift: 22},
  {decade: 1960, label: "1963 Burdick (38.8k)", lift: 14},
  {decade: 1990, label: "1994 Walker Evans", lift: 44},
  {decade: 2000, label: "2009 Brooklyn Costume", lift: 22},
  {decade: 2010, label: "2011 Bothmer (16.3k)", lift: 44},
];

const ERAS = [
  {label: "Founding", start: 1870, end: 1900},
  {label: "Gallery-building", start: 1910, end: 1930},
  {label: "Paper & Burdick", start: 1940, end: 1960},
  {label: "Gifts & mega-archives", start: 1970, end: 2020},
];

const container = d3.select(`#${CHART_ID}`);
if (container.empty()) {
  throw new Error(`#${CHART_ID} not found`);
}

container.append("h2")
  .attr("class", "chart-title")
  .text(container.attr("data-title") ?? TITLE);

const questionText = container.attr("data-question") ?? QUESTION;
if (questionText) {
  container.append("p")
    .attr("class", "question")
    .text(questionText);
}

// Controls
const controls = container.append("div")
  .style("display", "flex")
  .style("flex-wrap", "wrap")
  .style("justify-content", "center")
  .style("align-items", "center")
  .style("gap", "10px")
  .style("margin-bottom", "6px");

let mode = "display"; // "display" | "method"
let excludeEgypt = false;

const displayBtn = controls.append("button")
  .text("On view vs. In storage")
  .on("click", () => {
    mode = "display";
    updateControls();
    draw();
  });

const methodBtn = controls.append("button")
  .text("By acquisition method")
  .on("click", () => {
    mode = "method";
    updateControls();
    draw();
  });

const egyptBtn = controls.append("button")
  .text("Exclude Egyptian Art")
  .style("margin-left", "10px")
  .on("click", () => {
    excludeEgypt = !excludeEgypt;
    updateControls();
    draw();
  });

function updateControls() {
  for (const [btn, active] of [[displayBtn, mode === "display"], [methodBtn, mode === "method"]]) {
    btn.style("font-weight", active ? 700 : 400)
      .style("background", active ? "#ddd" : null);
  }
  egyptBtn
    .style("font-weight", excludeEgypt ? 700 : 400)
    .style("background", excludeEgypt ? "#e8dfcf" : null)
    .style("border-color", excludeEgypt ? INK : null)
    .text(excludeEgypt ? "✓ Excluding Egyptian Art" : "Exclude Egyptian Art");
}

// SVG
const svg = container.append("svg")
  .attr("viewBox", `0 0 ${width} ${height}`);

const g = svg.append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

// Tooltip
const tooltip = container.append("div")
  .attr("class", "tooltip");

function showTooltip(event, html) {
  const box = container.node().getBoundingClientRect();
  tooltip.html(html).style("opacity", 1);
  const tw = tooltip.node().offsetWidth;
  const th = tooltip.node().offsetHeight;
  let left = event.clientX - box.left + 12;
  let top = event.clientY - box.top + 12;
  if (left + tw > box.width) left = event.clientX - box.left - tw - 12;
  if (top + th > box.height) top = event.clientY - box.top - th - 12;
  tooltip.style("left", `${left}px`).style("top", `${top}px`);
}

function hideTooltip() {
  tooltip.style("opacity", 0);
}

const raw = await d3.csv(DATA_PATH, d3.autoType);
const fmtNum = d3.format(",");
const fmtPct = d3.format(".1%");

function buildDecades(scope) {
  const rows = raw.filter(d => d.scope === scope);
  const byDecade = d3.group(rows, d => d.decade);
  const decades = [...byDecade.keys()].sort((a, b) => a - b);
  return decades.map(decade => {
    const items = byDecade.get(decade) ?? [];
    const byMethod = new Map(items.map(d => [d.method, d]));
    const objects = d3.sum(items, d => d.objects);
    const onView = d3.sum(items, d => d.on_view);
    const methods = METHOD_ORDER.map(m => {
      const r = byMethod.get(m);
      return {method: m, objects: r ? r.objects : 0, onView: r ? r.on_view : 0};
    });
    return {
      decade,
      label: `${decade}s`,
      objects,
      onView,
      inStorage: objects - onView,
      rate: objects > 0 ? onView / objects : 0,
      methods,
    };
  });
}

function draw() {
  g.selectAll("*").remove();
  hideTooltip();

  const scope = excludeEgypt ? "Without Egyptian Art" : "All departments";
  const decades = buildDecades(scope);

  const x = d3.scaleBand()
    .domain(decades.map(d => d.decade))
    .range([0, w])
    .padding(0.24);

  const yMax = d3.max(decades, d => d.objects);
  const y = d3.scaleLinear()
    .domain([0, yMax * 1.12])
    .range([h, 0])
    .nice();

  // Left y-axis (object count)
  roughAxis(
    g.append("g").attr("class", "axis y-axis"),
    y, "left",
    {ticks: 5, format: d3.format("~s"), gridLength: w}
  );

  g.append("text")
    .attr("class", "axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -h / 2)
    .attr("y", -46)
    .attr("text-anchor", "middle")
    .attr("font-size", 11)
    .attr("fill", INK_2)
    .text("Objects acquired");

  // Bottom x-axis (decades)
  const xAxis = g.append("g")
    .attr("class", "axis x-axis")
    .attr("transform", `translate(0,${h})`);
  roughLine(xAxis, 0, 0, w, 0);

  xAxis.selectAll("text")
    .data(decades)
    .join("text")
      .attr("x", d => x(d.decade) + x.bandwidth() / 2)
      .attr("y", 18)
      .attr("text-anchor", "middle")
      .attr("font-size", 10.5)
      .attr("fill", INK_2)
      .text(d => d.decade === 2020 ? "2020–26" : d.label);

  // Era brackets below decade labels
  const eraGroup = g.append("g").attr("class", "era-brackets");
  for (const era of ERAS) {
    const x0 = x(era.start) + 2;
    const x1 = x(era.end) + x.bandwidth() - 2;
    const by = h + 32;
    eraGroup.append("path")
      .attr("d", `M${x0},${by - 4} V${by} H${x1} V${by - 4}`)
      .attr("fill", "none")
      .attr("stroke", CALLOUT_COLOR)
      .attr("stroke-width", 1);
    eraGroup.append("text")
      .attr("x", (x0 + x1) / 2)
      .attr("y", by + 14)
      .attr("text-anchor", "middle")
      .attr("font-size", 10)
      .attr("fill", INK_2)
      .text(era.label);
  }

  // Bars
  const barsLayer = g.append("g").attr("class", "bars");

  for (const d of decades) {
    const bx = x(d.decade);
    const bw = x.bandwidth();

    if (mode === "display") {
      const yTop = y(d.objects);
      const ySplit = y(d.onView);
      const storageH = ySplit - yTop;
      const onViewH = h - ySplit;

      if (storageH >= 1) {
        roughRect(barsLayer, bx, yTop, bw, storageH, {hatch: true});
      }
      if (onViewH >= 1) {
        roughRect(barsLayer, bx, ySplit, bw, onViewH, {fill: ON_VIEW_COLOR});
      }
    } else {
      let acc = 0;
      for (const m of d.methods) {
        if (m.objects <= 0) continue;
        const y0 = y(acc);
        const y1 = y(acc + m.objects);
        const segH = y0 - y1;
        if (segH >= 0.8) {
          roughRect(barsLayer, bx, y1, bw, segH, {
            fill: METHOD_COLORS[m.method],
            stroke: METHOD_COLORS[m.method],
            strokeWidth: 0.6,
          });
        }
        acc += m.objects;
      }
    }
  }

  // Right y-axis & % on view overlay line (in "display" mode)
  if (mode === "display") {
    const rateMax = excludeEgypt ? 0.18 : 0.30;
    const yRate = d3.scaleLinear().domain([0, rateMax]).range([h, 0]);

    const rAxis = g.append("g")
      .attr("class", "axis y-axis-right")
      .attr("transform", `translate(${w},0)`);
    roughLine(rAxis, 0, 0, 0, h, {color: RATE_COLOR, width: 0.9});

    for (const t of yRate.ticks(4)) {
      const ty = yRate(t);
      rAxis.append("text")
        .attr("x", 8)
        .attr("y", ty)
        .attr("dy", "0.35em")
        .attr("font-size", 10)
        .attr("fill", RATE_COLOR)
        .text(d3.format(".0%")(t));
    }

    rAxis.append("text")
      .attr("transform", "rotate(90)")
      .attr("x", h / 2)
      .attr("y", -46)
      .attr("text-anchor", "middle")
      .attr("font-size", 11)
      .attr("fill", RATE_COLOR)
      .text("% still on view today");

    const lineGen = d3.line()
      .x(d => x(d.decade) + x.bandwidth() / 2)
      .y(d => yRate(d.rate));

    g.append("path")
      .datum(decades)
      .attr("fill", "none")
      .attr("stroke", RATE_COLOR)
      .attr("stroke-width", 2)
      .attr("d", lineGen);

    const dots = g.append("g").attr("class", "rate-dots");
    for (const d of decades) {
      const cx = x(d.decade) + x.bandwidth() / 2;
      const cy = yRate(d.rate);
      dots.append("circle")
        .attr("cx", cx)
        .attr("cy", cy)
        .attr("r", 3.2)
        .attr("fill", RATE_COLOR)
        .attr("stroke", "#faf6ee")
        .attr("stroke-width", 1.2);
    }

    // Highlight key rate labels (peak 1910s, trough 1960s, rebound 2020s)
    const labelDecades = new Set([1910, 1960, 2020]);
    for (const d of decades) {
      if (!labelDecades.has(d.decade)) continue;
      const cx = x(d.decade) + x.bandwidth() / 2;
      const cy = yRate(d.rate);
      const offsetY = d.decade === 1960 ? -10 : -10;
      dots.append("text")
        .attr("x", cx)
        .attr("y", cy + offsetY)
        .attr("text-anchor", "middle")
        .attr("font-size", 10)
        .attr("font-weight", 700)
        .attr("fill", RATE_COLOR)
        .text(fmtPct(d.rate));
    }
  }

  // Landmark spike callouts (subtle vertical stems above bars)
  const calloutLayer = g.append("g").attr("class", "callouts");
  for (const c of CALLOUTS) {
    if (excludeEgypt && c.decade === 1910) continue;
    const d = decades.find(r => r.decade === c.decade);
    if (!d) continue;
    const cx = x(d.decade) + x.bandwidth() / 2;
    const barTop = y(d.objects);
    // Avoid colliding with the 1910s rate peak in display mode
    const extraLift = (mode === "display" && c.decade === 1910) ? 14 : 0;
    const labelY = Math.max(-18, barTop - c.lift - extraLift);
    calloutLayer.append("line")
      .attr("x1", cx).attr("y1", barTop - 3)
      .attr("x2", cx).attr("y2", labelY + 4)
      .attr("stroke", CALLOUT_COLOR)
      .attr("stroke-width", 1.15);
    calloutLayer.append("circle")
      .attr("cx", cx).attr("cy", barTop - 3).attr("r", 2.2)
      .attr("fill", CALLOUT_COLOR);
    calloutLayer.append("text")
      .attr("x", cx)
      .attr("y", labelY)
      .attr("text-anchor", c.decade === 2010 ? "end" : "middle")
      .attr("dx", c.decade === 2010 ? 18 : 0)
      .attr("font-size", 9.8)
      .attr("fill", INK_2)
      .text(c.label);
  }

  // Legend (top-left above plot area)
  const legend = g.append("g")
    .attr("class", "legend")
    .attr("transform", `translate(0, ${-margin.top + 14})`);

  if (mode === "display") {
    const items = [
      {label: "On view today", type: "rect", style: {fill: ON_VIEW_COLOR}},
      {label: "In storage", type: "rect", style: {hatch: true}},
      {label: "% still on view today", type: "line"},
    ];
    let lx = 0;
    for (const item of items) {
      const ig = legend.append("g").attr("transform", `translate(${lx}, 0)`);
      if (item.type === "rect") {
        roughRect(ig, 0, 0, 16, 10, item.style);
      } else {
        ig.append("line")
          .attr("x1", 0).attr("y1", 5).attr("x2", 16).attr("y2", 5)
          .attr("stroke", RATE_COLOR).attr("stroke-width", 2);
        ig.append("circle")
          .attr("cx", 8).attr("cy", 5).attr("r", 3)
          .attr("fill", RATE_COLOR);
      }
      ig.append("text")
        .attr("x", 22).attr("y", 5).attr("dy", "0.35em")
        .attr("font-size", 10.5)
        .attr("fill", item.type === "line" ? RATE_COLOR : INK)
        .text(item.label);
      lx += item.label.length * 6.5 + 38;
    }
  } else {
    let lx = 0;
    for (const m of METHOD_ORDER) {
      const ig = legend.append("g").attr("transform", `translate(${lx}, 0)`);
      roughRect(ig, 0, 0, 14, 10, {fill: METHOD_COLORS[m], stroke: METHOD_COLORS[m]});
      ig.append("text")
        .attr("x", 20).attr("y", 5).attr("dy", "0.35em")
        .attr("font-size", 10.5)
        .attr("fill", INK)
        .text(m);
      lx += m.length * 6.4 + 36;
    }
  }

  // Hover bands per decade
  const hoverLayer = g.append("g").attr("class", "hover-bands");
  hoverLayer.selectAll("rect")
    .data(decades)
    .join("rect")
      .attr("x", d => x(d.decade) - (x.step() - x.bandwidth()) / 2)
      .attr("y", 0)
      .attr("width", x.step())
      .attr("height", h)
      .attr("fill", INK)
      .attr("fill-opacity", 0)
      .on("mouseenter", event => d3.select(event.currentTarget).attr("fill-opacity", 0.05))
      .on("mousemove", (event, d) => {
        const title = d.decade === 2020 ? "2020–2026" : d.label;
        const callout = CALLOUTS.find(c => c.decade === d.decade);
        const note = callout ? `<br><i>Spike: ${callout.label}</i>` : "";
        if (mode === "display") {
          showTooltip(event,
            `<b>${title}</b> (${scope})<br>` +
            `${fmtNum(d.objects)} objects acquired<br>` +
            `${fmtNum(d.onView)} still on view (<b>${fmtPct(d.rate)}</b>)${note}`
          );
        } else {
          const breakdown = d.methods
            .filter(m => m.objects > 0)
            .map(m => `${m.method}: ${fmtNum(m.objects)} (${fmtPct(m.objects / d.objects)})`)
            .join("<br>");
          showTooltip(event,
            `<b>${title}</b> (${fmtNum(d.objects)} acquired)<br>${breakdown}${note}`
          );
        }
      })
      .on("mouseleave", event => {
        d3.select(event.currentTarget).attr("fill-opacity", 0);
        hideTooltip();
      });
}

updateControls();
draw();
