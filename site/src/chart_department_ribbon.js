// Department ribbon chart: each department's share of the whole collection (left) joined to its
// share of what's on view (right). Egyptian Art is highlighted in verdigris, every other department
// in warm gray, showing how Egyptian Art widens from ~5.6% of the collection to ~46.2% of what's
// on view while Drawings & Prints shrinks from ~36.8% to ~0.3%.
// Data: q10_departments.csv (department, objects, on_view)

import {PIGMENTS, INK, INK_2, GRAPHITE, stackedLabels} from "./paint.js";
import {isNarrow, pin, wipe, traceDown, phase} from "./scroll.js";

const DATA_PATH = "/data/q10_departments.csv";
const CHART_ID = "department-ribbon-chart";
const TITLE = "Collection vs. On View by Department";
const QUESTION = "Which departments make up the collection, and which fill the galleries?";

const width = isNarrow ? 340 : 1000;
const height = 560;
const top = 70;                    // room for the column titles
const colH = height - 100;         // height of each column
const colW = isNarrow ? 22 : 36;
const xLeft = isNarrow ? 122 : 290;                 // left column (department names + shares sit to its left)
const xRight = isNarrow ? 250 : width - 310;        // right column (shares + names to its right)
const GAP = 2;                     // gap between stacked slices
const OTHER_BELOW = 0.03;          // departments under 3% on both sides are grouped as "Other"

const FOCUS = "Egyptian Art";
const FOCUS_COLOR = PIGMENTS.verdigris;
const REST_COLOR = "#a39b90";

// Shorter names so the labels fit beside the columns
const SHORT = {
  "Drawings and Prints": "Drawings & Prints",
  "European Sculpture and Decorative Arts": "European Sculpture & Dec. Arts",
  "Arts of Africa, Oceania, and the Americas": "Africa, Oceania & the Americas",
  "Modern and Contemporary Art": "Modern & Contemporary Art",
};

const container = d3.select(`#${CHART_ID}`);
if (!container.empty()) {
  container.append("h2")
    .attr("class", "chart-title")
    .text(container.attr("data-title") ?? TITLE);

  container.append("p")
    .attr("class", "question")
    .text(container.attr("data-question") ?? QUESTION);

  const tooltip = container
    .append("div")
    .attr("class", "tooltip");

  function showTooltip(event, html) {
    const box = container.node().getBoundingClientRect();
    tooltip.html(html).style("opacity", 1);
    const tw = tooltip.node().offsetWidth, th = tooltip.node().offsetHeight;
    let left = event.clientX - box.left + 12, topPos = event.clientY - box.top + 12;
    if (left + tw > box.width) left = event.clientX - box.left - tw - 12;
    if (topPos + th > box.height) topPos = event.clientY - box.top - th - 12;
    tooltip.style("left", `${left}px`).style("top", `${topPos}px`);
  }

  function hideTooltip() {
    tooltip.style("opacity", 0);
  }

  const fmtPct = d3.format(".1%");
  const fmtNum = d3.format(",");

  const raw = await d3.csv(DATA_PATH, d3.autoType);
  const totalObjects = d3.sum(raw, d => d.objects);
  const totalOnView = d3.sum(raw, d => d.on_view);

  let rows = raw.map(d => ({
    name: d.department,
    objects: d.objects,
    onView: d.on_view,
    collectionShare: d.objects / totalObjects,
    onViewShare: d.on_view / totalOnView,
    displayRate: d.on_view / d.objects,
  }));
  const small = rows.filter(d => d.collectionShare < OTHER_BELOW && d.onViewShare < OTHER_BELOW && d.name !== FOCUS);
  rows = rows.filter(d => !small.includes(d)).sort((a, b) => b.collectionShare - a.collectionShare);
  if (small.length) {
    const objects = d3.sum(small, d => d.objects), onView = d3.sum(small, d => d.onView);
    rows.push({
      name: `Other departments (${small.length})`,
      objects,
      onView,
      collectionShare: objects / totalObjects,
      onViewShare: onView / totalOnView,
      displayRate: onView / objects,
      other: true,
    });
  }

  const svg = container.append("svg").attr("viewBox", `0 0 ${width} ${height + (isNarrow ? 20 : 0)}`).classed("fits", isNarrow);

  // Hatch for the left (whole collection) column, one pattern per color
  const defs = svg.append("defs");
  function hatch(c) {
    const id = `story-dept-hatch-${c.replace("#", "")}`;
    if (!defs.select(`#${id}`).empty()) return `url(#${id})`;
    const p = defs.append("pattern").attr("id", id).attr("patternUnits", "userSpaceOnUse")
      .attr("width", 5).attr("height", 5).attr("patternTransform", "rotate(45)");
    p.append("line").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", 5)
      .attr("stroke", c).attr("stroke-width", 1.4);
    return `url(#${id})`;
  }

  const color = d => d.name === FOCUS ? FOCUS_COLOR : REST_COLOR;

  // Column titles
  function columnTitle(x, title, sub) {
    svg.append("text").attr("x", x + colW / 2).attr("y", top - 34)
      .attr("text-anchor", "middle").attr("font-size", 14).attr("font-weight", 600).attr("fill", INK).text(title);
    svg.append("text").attr("x", x + colW / 2).attr("y", top - 18)
      .attr("text-anchor", "middle").attr("font-size", 11).attr("fill", INK_2).text(sub);
  }
  columnTitle(xLeft, isNarrow ? "Collection" : "Whole collection", `${fmtNum(totalObjects)} objects`);
  columnTitle(xRight, "On view", `${fmtNum(totalOnView)} objects`);

  // Stack the slices
  const scale = d3.scaleLinear([0, 1], [0, colH - GAP * (rows.length - 1)]);
  let yL = top, yR = top;
  for (const d of rows) {
    d.l0 = yL; d.l1 = yL + scale(d.collectionShare); yL = d.l1 + GAP;
    d.r0 = yR; d.r1 = yR + scale(d.onViewShare); yR = d.r1 + GAP;
  }

  const tipHtml = d =>
    `<b>${d.name}</b><br>` +
    `Collection: ${fmtNum(d.objects)} (${fmtPct(d.collectionShare)})<br>` +
    `On view: ${fmtNum(d.onView)} (${fmtPct(d.onViewShare)} of galleries)<br>` +
    `Display rate: <b>${fmtPct(d.displayRate)}</b>`;

  // Ribbons (the focus ribbon drawn last, on top)
  const x0 = xLeft + colW, x1 = xRight, mid = (x0 + x1) / 2;
  const ribbonPath = d => `M${x0},${d.l0} C${mid},${d.l0} ${mid},${d.r0} ${x1},${d.r0} ` +
    `L${x1},${d.r1} C${mid},${d.r1} ${mid},${d.l1} ${x0},${d.l1} Z`;

  const ribbons = svg.append("g").selectAll("path")
    .data([...rows].sort((a, b) => (a.name === FOCUS) - (b.name === FOCUS)))
    .join("path")
      .attr("d", ribbonPath)
      .attr("fill", color)
      .attr("opacity", d => d.name === FOCUS ? 0.75 : 0.28)
      .style("cursor", "pointer")
      .on("mouseenter", (_, d) => {
        ribbons.attr("opacity", r => r === d ? 0.85 : (r.name === FOCUS ? 0.35 : 0.14));
      })
      .on("mousemove", (event, d) => showTooltip(event, tipHtml(d)))
      .on("mouseleave", () => {
        ribbons.attr("opacity", d => d.name === FOCUS ? 0.75 : 0.28);
        hideTooltip();
      });

  // Columns: hatched on the left (whole collection), solid on the right (on view)
  const columns = svg.append("g");
  const landed = columns.append("g");   // the on-view column
  for (const d of rows) {
    const c = color(d);
    const hL = Math.max(d.l1 - d.l0, 1), hR = Math.max(d.r1 - d.r0, 1);
    const bindHover = sel => sel
      .style("cursor", "pointer")
      .on("mouseenter", () => ribbons.attr("opacity", r => r === d ? 0.85 : (r.name === FOCUS ? 0.35 : 0.14)))
      .on("mousemove", event => showTooltip(event, tipHtml(d)))
      .on("mouseleave", () => {
        ribbons.attr("opacity", r => r.name === FOCUS ? 0.75 : 0.28);
        hideTooltip();
      });
    bindHover(columns.append("rect").attr("x", xLeft).attr("y", d.l0).attr("width", colW).attr("height", hL)
      .attr("fill", hL > 2 ? hatch(c) : c).attr("stroke", hL > 2 ? c : "none").attr("stroke-width", 0.8));
    bindHover(landed.append("rect").attr("x", xRight).attr("y", d.r0).attr("width", colW).attr("height", hR)
      .attr("fill", c).datum(d));
  }

  // Spread labels apart so small slices don't overlap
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

  const name = d => SHORT[d.name] ?? d.name;
  const weight = d => d.name === FOCUS ? 700 : 400;
  const fill = d => d.name === FOCUS ? FOCUS_COLOR : INK;
  const labels = svg.append("g");

  const left = spread(rows.map(d => ({d, y: (d.l0 + d.l1) / 2})), isNarrow ? 25 : 14);
  labels.selectAll("text.left").data(left).join("text")
    .attr("class", "left")
    .attr("x", xLeft - (isNarrow ? 12 : 22)).attr("y", p => p.y + 4).attr("text-anchor", "end")
    .attr("font-size", 12).attr("font-weight", p => weight(p.d)).attr("fill", p => fill(p.d))
    .text(p => isNarrow ? null : `${name(p.d)}  ${fmtPct(p.d.collectionShare)}`);
  if (isNarrow) stackedLabels(labels.selectAll("text.left"), p => name(p.d), p => fmtPct(p.d.collectionShare));
  labels.selectAll("line.left").data(left).join("line")
    .attr("x1", xLeft - 4).attr("y1", p => (p.d.l0 + p.d.l1) / 2)
    .attr("x2", xLeft - (isNarrow ? 10 : 20)).attr("y2", p => p.y).attr("stroke", GRAPHITE);

  const right = spread(rows.map(d => ({d, y: (d.r0 + d.r1) / 2})));
  labels.selectAll("text.right").data(right).join("text")
    .attr("class", "right")
    .attr("x", xRight + colW + (isNarrow ? 12 : 22)).attr("y", p => p.y + 4)
    .attr("font-size", 12).attr("font-weight", p => weight(p.d)).attr("fill", p => fill(p.d))
    .text(p => isNarrow ? fmtPct(p.d.onViewShare) : `${fmtPct(p.d.onViewShare)}  ${name(p.d)}`);
  labels.selectAll("line.right").data(right).join("line")
    .attr("class", "right")
    .attr("x1", xRight + colW + 4).attr("y1", p => (p.d.r0 + p.d.r1) / 2)
    .attr("x2", xRight + colW + (isNarrow ? 10 : 20)).attr("y2", p => p.y).attr("stroke", GRAPHITE);

  // The chart holds still while scrolling carries each department across to the galleries: first
  // every other department, thinning out as it goes, then Egyptian Art, which widens instead.
  const travel = xRight - xLeft - colW;
  const rest = ribbons.filter(d => d.name !== FOCUS), focus = ribbons.filter(d => d.name === FOCUS);
  const restGroup = svg.insert("g", () => ribbons.node().parentNode);
  rest.each(function () { restGroup.node().append(this); });
  const sweepRest = wipe(restGroup, xLeft + colW, 0, travel, height);
  const sweepFocus = wipe(d3.select(focus.node().parentNode), xLeft + colW, 0, travel, height);
  const arrives = (sel, isFocus, on) => sel.filter(d => ((d.d ?? d).name === FOCUS) === isFocus).attr("opacity", on ? 1 : 0);


  // Optional right-angle leader lines connecting department photos to the left/right columns
  const deptFinds = container.node().querySelector(".find-row[data-dept-finds]");
  if (deptFinds) {
    container.node().append(deptFinds);
    const layer = container.append("svg").attr("class", "dept-leaders");
    traceDown(layer);
    const LEADER_COLOR = "#9a9082";
    const drawLeaders = () => {
      layer.selectAll("*").remove();
      const lb = layer.node().getBoundingClientRect();
      const sb = svg.node().getBoundingClientRect();
      if (!lb.width || !sb.width) return;
      layer.attr("viewBox", `0 0 ${lb.width} ${lb.height}`);

      const leftTextNodes = labels.selectAll("text.left").nodes();
      const rightTextNodes = labels.selectAll("text.right").nodes();
      const minLeft = Math.min(...leftTextNodes.map(el => el.getBoundingClientRect().left - lb.left));
      const maxRight = Math.max(...rightTextNodes.map(el => el.getBoundingClientRect().right - lb.left));

      for (const fig of deptFinds.querySelectorAll("figure[data-dept]")) {
        const deptName = fig.dataset.dept;
        const side = fig.dataset.side ?? "right";
        const img = fig.querySelector("img");
        if (!img) continue;
        const fb = img.getBoundingClientRect();
        const fx = fb.left - lb.left + fb.width / 2;
        const fy = fb.top - lb.top - 6;

        let dotX, dotY, gutterX;
        if (side === "left") {
          const idx = left.findIndex(p => p.d.name === deptName);
          if (idx < 0) continue;
          const tBox = leftTextNodes[idx].getBoundingClientRect();
          dotX = tBox.left - lb.left - 8;
          dotY = tBox.top - lb.top + tBox.height / 2;
          gutterX = Math.max(8, minLeft - 14);
        } else {
          const idx = right.findIndex(p => p.d.name === deptName);
          if (idx < 0) continue;
          const tBox = rightTextNodes[idx].getBoundingClientRect();
          dotX = tBox.right - lb.left + 8;
          dotY = tBox.top - lb.top + tBox.height / 2;
          gutterX = Math.min(lb.width - 8, maxRight + 14);
        }

        const pathD = `M${dotX},${dotY} H${gutterX} V${fy - 14} H${fx} V${fy}`;
        layer.append("path")
          .attr("d", pathD)
          .attr("fill", "none")
          .attr("stroke", LEADER_COLOR)
          .attr("stroke-width", 1.15)
          .attr("stroke-linecap", "round")
          .attr("stroke-linejoin", "round");
        layer.append("circle")
          .attr("cx", dotX).attr("cy", dotY).attr("r", 2.6)
          .attr("fill", LEADER_COLOR);
      }
    };
    drawLeaders();
    window.addEventListener("resize", drawLeaders);
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(drawLeaders).observe(container.node());
    }
    for (const img of deptFinds.querySelectorAll("img")) {
      if (!img.complete) img.addEventListener("load", drawLeaders);
    }
  }

  pin(container.node(), t => {
    const others = phase(t, 0.05, 0.45), egypt = phase(t, 0.5, 0.92);
    sweepRest(others);
    sweepFocus(egypt);
    const marks = [landed.selectAll("rect"), labels.selectAll(".right")];
    for (const m of marks) { arrives(m, false, others >= 1); arrives(m, true, egypt >= 1); }
    container.select(".dept-leaders").style("opacity", egypt >= 1 ? 1 : 0);
  }, {length: 1.1, focus: svg.node()});
}
