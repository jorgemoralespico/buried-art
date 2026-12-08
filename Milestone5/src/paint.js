// colors palette and hand drawn shapes for all the charts
// needs D3 and Rough.js on the page, before the chart scripts:
// <script src="https://cdn.jsdelivr.net/npm/d3@7"></script>
// <script src="https://cdn.jsdelivr.net/npm/roughjs@4.6.6/bundled/rough.js"></script>
//
// In each chart file:
// import {regionColor, roughRect, roughLine, roughAxis} from "./paint.js";


// color palette

export const PIGMENTS = {
  ultramarine: "#2b4ea8",
  vermilion:   "#d0482c",
  verdigris:   "#1f9a78",
  ochre:       "#c8951e",
  madder:      "#a8327a",
  cerulean:    "#6fa8e8",
  umber:       "#6b4423",
  indigo:      "#2e2a5c",
};
export const CATEGORY_COLORS = Object.values(PIGMENTS);

export const INK = "#221d18";
export const INK_2 = "#5d554c";
export const GRAPHITE = "#8a8279";

// Region colors remain constant throughout all charts
export const REGIONS = ["Europe", "North America", "Middle East & North Africa", "East & Southeast Asia",
  "Latin America & Caribbean", "South & Central Asia", "Sub-Saharan Africa", "Oceania"];
export const regionColor = d3.scaleOrdinal(REGIONS, CATEGORY_COLORS).unknown(GRAPHITE);

// blue sequential scale: d3.scaleSequential(ramp)
export const ramp = d3.piecewise(d3.interpolateLab, ["#e6e8ef", "#b4c0e0", "#7b93cf", "#2b4ea8", "#172c66"]);

// Diverging scale verimillion to ultramarine: d3.scaleDivergingLog(diverging).domain([1/10, 1, 10])
export const diverging = d3.piecewise(d3.interpolateLab, ["#7d2414", "#d0482c", "#efe9e1", "#2b4ea8", "#18295e"]);

// Dark text on light cells, white text on dark cells
export const textOn = fill => d3.lab(fill).l > 60 ? INK : "#fff";


// Shape drawing with Rough.js
//
// Each function draws one shape into a D3 group and returns it as a D3 selection, so hovers works as usual
function draw(group, makeShape) {
  const node = group.node();
  const rc = rough.svg(node.ownerSVGElement ?? node);   // a <g> inside an svg, or the <svg> itself
  return group.append(() => makeShape(rc));
}

// Generates a seed number from the shape's position so that all cells dont look identical
const seedFrom = (x, y) => Math.round(Math.abs(x) * 17 + Math.abs(y) * 17) + 1;

// Line drawing
// Makes a thin pencil by default, unless you pass a color and width for a brushstroke.
export function roughLine(group, x1, y1, x2, y2, {color = GRAPHITE, width = 1, bowing = null} = {}) {
  const thick = width >= 3;
  return draw(group, rc => rc.line(x1, y1, x2, y2, {
    stroke: color,
    strokeWidth: width,
    roughness: thick ? 2 : 0.8,
    bowing: bowing ?? (thick ? 3 : 1),
    disableMultiStroke: thick,
    seed: seedFrom(x1, y1),
  }));
}

// Rectangle drawing
// filled with a color, or hatched for "not on view" or "everyone else"
export function roughRect(group, x, y, w, h, {fill = GRAPHITE, hatch = false} = {}) {
  return draw(group, rc => rc.rectangle(x, y, w, h, {
    fill: hatch ? "#a39b90" : fill,
    fillStyle: hatch ? "hachure" : "solid",
    hachureAngle: -45,
    hachureGap: 6,
    fillWeight: 0.6,
    stroke: hatch ? GRAPHITE : fill,
    strokeWidth: 0.8,
    roughness: 0.9,
    seed: seedFrom(x, y),
  }));
}

// Circle drawing
export function roughCircle(group, cx, cy, r, {fill = GRAPHITE} = {}) {
  return draw(group, rc => rc.circle(cx, cy, r * 2, {
    fill, fillStyle: "solid", stroke: fill, strokeWidth: 0.6, roughness: 0.8, 
    seed: seedFrom(cx, cy),
  }));
}

// Pie slice drawing
// Angles follow d3.pie (0 = 12 o'clock, clockwise). hatch = lines in the slice's own color
export function roughArc(group, cx, cy, r, startAngle, endAngle, {fill = GRAPHITE, hatch = false} = {}) {
  return draw(group, rc => rc.arc(cx, cy, r * 2, r * 2,
    startAngle - Math.PI / 2, endAngle - Math.PI / 2, true, {
    fill,
    fillStyle: hatch ? "hachure" : "solid",
    hachureAngle: -45,
    hachureGap: 6,
    fillWeight: 0.8,
    stroke: fill,
    strokeWidth: 0.8,
    roughness: 0.9,
    seed: seedFrom(startAngle * 100, endAngle * 100),
  }));
}

// axis drawing
// orient = "left" or "bottom"
// gridLength = how far gridlines reach across the chart
export function roughAxis(group, scale, orient, {ticks = 5, format = null, gridLength = 0} = {}) {
  const axis = orient === "left" ? d3.axisLeft(scale) : d3.axisBottom(scale);
  axis.ticks(ticks)
    .tickSize(0)
    .tickPadding(8);
  if (format) axis.tickFormat(format);
  group.call(axis);
  group.select(".domain").remove();
  group.selectAll("text").attr("fill", INK_2);

  const [start, end] = scale.range();
  if (orient === "left") roughLine(group, 0, start, 0, end);
  else roughLine(group, start, 0, end, 0);

  if (gridLength > 0 && scale.ticks) {
    for (const value of scale.ticks(ticks)) {
      const p = scale(value);
      if (orient === "left") roughLine(group, 0, p, gridLength, p, {color: "#c4bdb3", width: 0.6});
      else roughLine(group, p, 0, p, -gridLength, {color: "#c4bdb3", width: 0.6});
    }
  }
  return group;
}
