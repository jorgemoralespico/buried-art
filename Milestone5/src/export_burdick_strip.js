// Poster-only chart, used by the export page (pages/export.html), not by any site page.
// Every object in the Burdick collection as one gray dot in a long strip, with the single
// object on view as one green dot: gray = in storage, green = on view, as on the rest of the poster.
// Data: q12_burdick_makers.csv, q12_burdick_on_view.csv (scripts/prepare-q12.js)
//
// The export page replaces the three constants below: width (layout units), height (0 = from the
// dot size; otherwise the dots are sized to fill it) and DOT_UNITS (dot spacing, from the dot-size setting).

import {INK, INK_2, PIGMENTS} from "./paint.js";

const width = 900;
const height = 0;
const DOT_UNITS = 4;

const MAKERS_PATH = "../data/q12_burdick_makers.csv";
const ON_VIEW_PATH = "../data/q12_burdick_on_view.csv";
const CHART_ID = "burdick-strip-chart";

const STORAGE_GRAY = "#b5ada1";
const ON_VIEW_GREEN = PIGMENTS.verdigris;
const ANNOTATION_H = 62;   // leader line + two lines of text under the strip

const container = d3.select(`#${CHART_ID}`);
const fmt = d3.format(",");

const [makers, [onView]] = await Promise.all([
  d3.csv(MAKERS_PATH, d3.autoType),
  d3.csv(ON_VIEW_PATH),   // text, so gallery "099" stays "099"
]);
const total = d3.sum(makers, d => d.objects);

// Dot spacing: fixed (from the dot-size setting), or the largest that fits every dot in the height
function fitCell(w, h, n) {
  let cell = Math.sqrt(w * h / n);
  while (cell > 0.2 && Math.floor(w / cell) * Math.floor(h / cell) < n) cell *= 0.995;
  return cell;
}
const gridW = width;
const cell = height > 0 ? fitCell(gridW, Math.max(10, height - ANNOTATION_H), total) : DOT_UNITS;
const cols = Math.max(1, Math.floor(gridW / cell));
const rows = Math.ceil(total / cols);
const gridH = rows * cell;
const fullH = height > 0 ? height : gridH + ANNOTATION_H;
container.attr("data-dot-units", cell);   // the export page reports the printed dot size

// The object on view is the last dot (end of the strip), as on the site's dot grid
const onIndex = total - 1;
const pos = i => ({x: (i % cols) * cell + cell / 2, y: Math.floor(i / cols) * cell + cell / 2});

// Dots on a canvas (39k SVG shapes would be slow), the green dot and the label on an SVG overlay
const wrap = container.append("div").style("position", "relative");
const canvas = wrap.append("canvas")
  .style("display", "block")
  .style("width", "100%")
  .style("aspect-ratio", `${width} / ${fullH}`)
  .node();
const ratio = window.devicePixelRatio || 1;
canvas.width = Math.round(width * ratio);
canvas.height = Math.round(fullH * ratio);
const ctx = canvas.getContext("2d");
ctx.scale(ratio, ratio);
ctx.fillStyle = STORAGE_GRAY;
const r = cell * 0.4;
for (let i = 0; i < total; i++) {
  if (i === onIndex) continue;
  const {x, y} = pos(i);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

const overlay = wrap.append("svg")
  .attr("viewBox", `0 0 ${width} ${fullH}`)
  .style("position", "absolute")
  .style("inset", "0")
  .style("width", "100%")
  .style("height", "100%");

const {x: gx, y: gy} = pos(onIndex);
overlay.append("circle").attr("cx", gx).attr("cy", gy).attr("r", Math.max(r * 1.6, 2.2)).attr("fill", ON_VIEW_GREEN);
overlay.append("circle").attr("cx", gx).attr("cy", gy).attr("r", Math.max(cell * 2.2, 8))
  .attr("fill", "none").attr("stroke", ON_VIEW_GREEN).attr("stroke-width", 1.5);

// Label under the strip, aligned to the green dot on the side with more room
const ringR = Math.max(cell * 2.2, 8);
const lineTop = Math.max(gy + ringR, gridH + 2);
overlay.append("line")
  .attr("x1", gx).attr("y1", gy + ringR).attr("x2", gx).attr("y2", gridH + 16)
  .attr("stroke", ON_VIEW_GREEN).attr("stroke-width", 1.2);
const anchorEnd = gx > width / 2;
const labelX = anchorEnd ? gx + 4 : gx - 4;
const label = overlay.append("text")
  .attr("x", labelX).attr("y", Math.max(lineTop, gridH + 16) + 14)
  .attr("text-anchor", anchorEnd ? "end" : "start")
  .attr("fill", INK);
label.append("tspan")
  .attr("font-size", 13).attr("font-weight", 700)
  .text(`1 of ${fmt(total)} on view`);
label.append("tspan")
  .attr("x", labelX).attr("dy", 17)
  .attr("font-size", 11).attr("fill", INK_2)
  .text(`${onView.title.replace(/\s*\(.*\)$/, "")}, ${onView.date}`);

// Key on the other side: what a dot is
overlay.append("text")
  .attr("x", anchorEnd ? 0 : width)
  .attr("y", gridH + 30)
  .attr("text-anchor", anchorEnd ? "start" : "end")
  .attr("font-size", 11)
  .attr("fill", INK_2)
  .text(`Each dot is one object in the Jefferson R. Burdick collection: ${fmt(total)} in all`);
