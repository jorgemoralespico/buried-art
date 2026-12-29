// Rotation over time: 1 snapshot vs. 5.5 years (2021-2026) by department
// Data: rotation_departments.csv (made by src/rotation.py)

import {PIGMENTS, INK, INK_2, GRAPHITE, roughRect, roughAxis} from "./paint.js";
import {isNarrow} from "./scroll.js";

const DATA_PATH = "/data/rotation_departments.csv";

const width = isNarrow ? 340 : 980;
const rowHeight = isNarrow ? 46 : 29;     // phones: name and value sit above the bar
const margin = isNarrow ? {top: 52, right: 8, bottom: 46, left: 10} : {top: 52, right: 175, bottom: 54, left: 265};
const w = width - margin.left - margin.right;

const CHART_ID = "rotation-chart";
const TITLE = "Does Rotation Rescue the Buried Collection?";
const QUESTION = "Across 5 snapshots from 2021 to 2026, how much more of each department ever reaches the walls?";

const SINGLE_COLOR = PIGMENTS.verdigris;
const EVER_COLOR = PIGMENTS.ochre;
const MULT_COLOR = PIGMENTS.ultramarine;

// Departments whose 5.5-year swings reflect major gallery renovations/closures
const RENOVATION_NOTES = {
  "Ancient West Asian Art": "galleries closed for renovation",
  "The American Wing": "visible-storage reclassification",
  "Arts of Africa, Oceania, and the Americas": "Rockefeller Wing renovation",
};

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

const controls = container.append("div")
  .style("display", "flex")
  .style("justify-content", "center")
  .style("gap", "10px")
  .style("margin-bottom", "6px");

let mode = "share"; // "share" | "turnover"

const shareBtn = controls.append("button")
  .text("Share of collection seen (1 snapshot vs. 5.5 yrs)")
  .on("click", () => { mode = "share"; updateControls(); draw(); });

const multBtn = controls.append("button")
  .text("Rotation turnover (unique ÷ single snapshot)")
  .on("click", () => { mode = "turnover"; updateControls(); draw(); });

function updateControls() {
  for (const [btn, active] of [[shareBtn, mode === "share"], [multBtn, mode === "turnover"]]) {
    btn.style("font-weight", active ? 700 : 400)
      .style("background", active ? "var(--pressed)" : null);
  }
}

const svg = container.append("svg").classed("fits", isNarrow);
const g = svg.append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

const tooltip = container.append("div").attr("class", "tooltip");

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
const data = raw.map(d => ({
  ...d,
  singlePct: d.single_snapshot / d.collection,
  everPct: d.ever_on_view / d.collection,
  mult: d.single_snapshot > 0 ? d.ever_on_view / d.single_snapshot : 0,
  permPct: d.ever_on_view > 0 ? d.permanent_all_snaps / d.ever_on_view : 0,
}));

const fmtNum = d3.format(",");
const fmtPct = v => (v > 0 && v < 0.001 ? "<0.1%" : d3.format(".1%")(v));

function draw() {
  g.selectAll("*").remove();
  hideTooltip();

  const rows = mode === "share"
    ? [...data].sort((a, b) => b.everPct - a.everPct)
    : [...data].sort((a, b) => b.mult - a.mult);

  const h = rows.length * rowHeight;
  svg.attr("viewBox", `0 0 ${width} ${h + margin.top + margin.bottom}`);

  const y = d3.scaleBand()
    .domain(rows.map(d => d.department))
    .range([0, h])
    .paddingInner(isNarrow ? 0.7 : 0.28)
    .paddingOuter(isNarrow ? 0.55 : 0.28);

  const x = mode === "share"
    ? d3.scaleLinear().domain([0, 0.90]).range([0, w])
    : d3.scaleLinear().domain([0, Math.min(8.5, d3.max(rows, d => d.mult))]).range([0, w]);

  roughAxis(
    g.append("g").attr("class", "axis x-axis").attr("transform", `translate(0,${h})`),
    x, "bottom",
    mode === "share"
      ? {ticks: 5, format: d3.format(".0%"), gridLength: h}
      : {ticks: 5, format: v => `${v}×`, gridLength: h}
  );

  g.append("text")
    .attr("class", "axis-label")
    .attr("x", w / 2)
    .attr("y", h + 38)
    .attr("text-anchor", "middle")
    .attr("font-size", 11.5)
    .attr("fill", INK_2)
    .text(mode === "share"
      ? "Share of department's collection on view"
      : isNarrow ? "Unique objects seen ÷ single snapshot (capped at 8.5×)"
      : "Unique objects seen across 5 snapshots ÷ single snapshot (capped at 8.5×)");

  // Department labels
  g.append("g")
    .selectAll("text")
    .data(rows)
    .join("text")
      .attr("x", isNarrow ? 0 : -10)
      .attr("y", d => y(d.department) + (isNarrow ? -17 : y.bandwidth() / 2))
      .attr("dy", isNarrow ? null : "0.35em")
      .attr("text-anchor", isNarrow ? "start" : "end")
      .attr("font-size", 11)
      .attr("font-weight", d => ["Drawings and Prints", "Photographs", "Egyptian Art"].includes(d.department) ? 700 : isNarrow ? 600 : 400)
      .attr("fill", INK)
      .text(d => d.department);

  const bars = g.append("g").attr("class", "bars");

  for (const d of rows) {
    const top = y(d.department);
    const bh = y.bandwidth();

    if (mode === "share") {
      const wSingle = x(d.singlePct);
      const wEver = x(d.everPct);
      if (wEver - wSingle >= 1) {
        roughRect(bars, wSingle, top, wEver - wSingle, bh, {fill: EVER_COLOR, stroke: EVER_COLOR});
      }
      if (wSingle >= 1) {
        roughRect(bars, 0, top, wSingle, bh, {fill: SINGLE_COLOR, stroke: SINGLE_COLOR});
      } else if (wEver >= 1) {
        roughRect(bars, 0, top, wEver, bh, {fill: EVER_COLOR, stroke: EVER_COLOR});
      }
      g.append("text")
        .attr("x", isNarrow ? 0 : Math.max(wEver, 2) + 8)
        .attr("y", isNarrow ? top - 5 : top + bh / 2)
        .attr("dy", isNarrow ? null : "0.35em")
        .attr("font-size", 10.5)
        .attr("fill", INK_2)
        .text(`${fmtPct(d.singlePct)} → ${fmtPct(d.everPct)} (${fmtNum(d.ever_on_view)} ever)`);
    } else {
      const capped = d.mult > 8.5;
      const bw = x(Math.min(d.mult, 8.5));
      const fill = RENOVATION_NOTES[d.department] ? GRAPHITE : MULT_COLOR;
      if (bw >= 1) {
        roughRect(bars, 0, top, bw, bh, {fill, stroke: fill});
      }
      const note = RENOVATION_NOTES[d.department] ? ` (${RENOVATION_NOTES[d.department]})` : "";
      g.append("text")
        .attr("x", isNarrow ? 0 : bw + 8)
        .attr("y", isNarrow ? top - 5 : top + bh / 2)
        .attr("dy", isNarrow ? null : "0.35em")
        .attr("font-size", 10.5)
        .attr("fill", INK_2)
        .text(`${d.mult.toFixed(1)}×${capped ? " ↗" : ""}${note}`);
    }

    bars.append("rect")
      .attr("x", -margin.left)
      .attr("y", top - (y.step() - bh) / 2)
      .attr("width", width)
      .attr("height", y.step())
      .attr("fill", INK)
      .attr("fill-opacity", 0)
      .on("mouseenter", event => d3.select(event.currentTarget).attr("fill-opacity", 0.05))
      .on("mousemove", event => {
        const note = RENOVATION_NOTES[d.department]
          ? `<br><i>Note: ${RENOVATION_NOTES[d.department]}</i>` : "";
        showTooltip(event,
          `<b>${d.department}</b> (${fmtNum(d.collection)} objects)<br>` +
          `Single snapshot (Dec 2026): ${fmtNum(d.single_snapshot)} (${fmtPct(d.singlePct)})<br>` +
          `Ever on view (5 snapshots, 2021–2026): <b>${fmtNum(d.ever_on_view)}</b> (${fmtPct(d.everPct)})<br>` +
          `On view in all 5 snapshots: ${fmtNum(d.permanent_all_snaps)} (${fmtPct(d.permPct)} of ever-shown)${note}`
        );
      })
      .on("mouseleave", event => {
        d3.select(event.currentTarget).attr("fill-opacity", 0);
        hideTooltip();
      });
  }

  // Legend
  const legend = g.append("g")
    .attr("class", "legend")
    .attr("transform", `translate(0, ${-margin.top + 16})`);

  const items = mode === "share"
    ? [
        {label: "On view in Dec 2026 snapshot", style: {fill: SINGLE_COLOR, stroke: SINGLE_COLOR}},
        {label: "Additional unique works seen across 2021–2026", style: {fill: EVER_COLOR, stroke: EVER_COLOR}},
      ]
    : [
        {label: "Routine rotation / exhibition turnover", style: {fill: MULT_COLOR, stroke: MULT_COLOR}},
        {label: "Affected by major gallery renovation", style: {fill: GRAPHITE, stroke: GRAPHITE}},
      ];

  let lx = 0;
  for (const [i, item] of items.entries()) {
    const ig = legend.append("g").attr("transform", isNarrow ? `translate(0, ${i * 17 - 8})` : `translate(${lx}, 0)`);
    roughRect(ig, 0, 0, 15, 10, item.style);
    ig.append("text")
      .attr("x", 21).attr("y", 5).attr("dy", "0.35em")
      .attr("font-size", 10.5)
      .attr("fill", INK)
      .text(item.label);
    lx += item.label.length * 6.0 + 38;
  }
}

updateControls();
draw();
