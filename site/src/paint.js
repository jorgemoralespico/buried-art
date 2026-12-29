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
// Set to false for clean, straight shapes (same colors, fills and hatching, no wobble)
// Hand-drawn everywhere except the one-page article, which stays clean
export const HAND_DRAWN = !/\/(one-page|poster)(\.html)?$/.test(location.pathname);

// How strong the hand-drawn wobble is: 1 = the original sketchy look, 0 = straight lines.
// Scales every shape's roughness and bowing, and draws single strokes when it is below 1.
export const ROUGHNESS = 0.15;

const FLAT = {roughness: 0, bowing: 0, disableMultiStroke: true};
const SHAPES = new Set(["line", "rectangle", "ellipse", "circle", "linearPath", "polygon", "arc", "curve", "path"]);

// Options applied last to every shape: flat when HAND_DRAWN is false, otherwise scaled by ROUGHNESS
function adjust(options) {
  if (!HAND_DRAWN) return {...options, ...FLAT};
  if (ROUGHNESS >= 1) return options;
  return {
    ...options,
    roughness: (options.roughness ?? 1) * ROUGHNESS,
    bowing: (options.bowing ?? 1) * ROUGHNESS,
    disableMultiStroke: true,
    disableMultiStrokeFill: true,
  };
}

// rough.svg(node), with adjust() applied to every shape's options
export function roughSvg(node) {
  const rc = rough.svg(node);
  return new Proxy(rc, {
    get(target, prop) {
      const value = target[prop];
      if (!SHAPES.has(prop)) return typeof value === "function" ? value.bind(target) : value;
      return (...args) => {
        const last = args.at(-1);
        if (last && typeof last === "object" && !Array.isArray(last)) args[args.length - 1] = adjust(last);
        else args.push(adjust({}));
        return value.apply(target, args);
      };
    },
  });
}

// Each function draws one shape into a D3 group and returns it as a D3 selection, so hovers works as usual
function draw(group, makeShape) {
  const node = group.node();
  const rc = roughSvg(node.ownerSVGElement ?? node);   // a <g> inside an svg, or the <svg> itself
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
// stroke / strokeWidth: optional border override (e.g. a hatched tile outlined in its category color)
export function roughRect(group, x, y, w, h, {fill = GRAPHITE, hatch = false, stroke = null, strokeWidth = 0.8} = {}) {
  return draw(group, rc => rc.rectangle(x, y, w, h, {
    fill: hatch ? "#a39b90" : fill,
    fillStyle: hatch ? "hachure" : "solid",
    hachureAngle: -45,
    hachureGap: 6,
    fillWeight: 0.6,
    stroke: stroke ?? (hatch ? GRAPHITE : fill),
    strokeWidth,
    roughness: 0.9,
    seed: seedFrom(x, y),
  }));
}

// Exact SVG paths for curved shapes. Rough.js's own circle/arc builders still wobble a little at
// roughness 0 (an arc starts from a point at 0.9 × the radius), so when HAND_DRAWN is false the
// curved shapes are drawn with rc.path() on these true curves instead.
const circlePath = (cx, cy, r) =>
  `M${cx - r},${cy} A${r},${r} 0 1 0 ${cx + r},${cy} A${r},${r} 0 1 0 ${cx - r},${cy} Z`;

// d3.pie angles: 0 = 12 o'clock, clockwise
function slicePath(cx, cy, r, startAngle, endAngle) {
  if (endAngle - startAngle >= 2 * Math.PI - 1e-6) return circlePath(cx, cy, r);
  const point = a => `${cx + r * Math.sin(a)},${cy - r * Math.cos(a)}`;
  const large = endAngle - startAngle > Math.PI ? 1 : 0;
  return `M${cx},${cy} L${point(startAngle)} A${r},${r} 0 ${large} 1 ${point(endAngle)} Z`;
}

// Circle drawing
export function roughCircle(group, cx, cy, r, {fill = GRAPHITE} = {}) {
  const options = {
    fill, fillStyle: "solid", stroke: fill, strokeWidth: 0.6, roughness: 0.8,
    seed: seedFrom(cx, cy),
  };
  return draw(group, rc => HAND_DRAWN
    ? rc.circle(cx, cy, r * 2, options)
    : rc.path(circlePath(cx, cy, r), options));
}

// Pie slice drawing
// Angles follow d3.pie (0 = 12 o'clock, clockwise). hatch = lines in the slice's own color
export function roughArc(group, cx, cy, r, startAngle, endAngle, {fill = GRAPHITE, hatch = false} = {}) {
  const options = {
    fill,
    fillStyle: hatch ? "hachure" : "solid",
    hachureAngle: -45,
    hachureGap: 6,
    fillWeight: 0.8,
    stroke: fill,
    strokeWidth: 0.8,
    roughness: 0.9,
    seed: seedFrom(startAngle * 100, endAngle * 100),
  };
  return draw(group, rc => HAND_DRAWN
    ? rc.arc(cx, cy, r * 2, r * 2, startAngle - Math.PI / 2, endAngle - Math.PI / 2, true, options)
    : rc.path(slicePath(cx, cy, r, startAngle, endAngle), options));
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

// Phone version of a label beside a column: the name wrapped onto up to two short lines, then its value
export function stackedLabels(labels, name, value, {maxChars = 20} = {}) {
  labels.attr("font-size", 10).each(function (d) {
    const lines = [""];
    for (const word of [...name(d).split(" "), value(d)]) {
      const last = lines.length - 1;
      if (lines[last] && (lines[last] + " " + word).length > maxChars) lines.push(word);
      else lines[last] = (lines[last] + " " + word).trim();
    }
    const text = d3.select(this), x = text.attr("x");
    text.selectAll("tspan").data(lines).join("tspan")
      .attr("x", x)
      .attr("dy", (_, i) => i ? 11 : -(lines.length - 1) * 5.5)
      .text(line => line);
  });
}
