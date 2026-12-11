// Poster export tool (pages/export.html). Dev-only: run `npm run dev` and open /pages/export.html.
//
// How the sizing works: every chart draws in a fixed coordinate space ("const width = 900;")
// with labels around 11 units tall, and the SVG is scaled to whatever size it is printed at.
// To print the 11-unit labels at P points on a W-inch-wide chart, the chart has to be laid out
// W*72 / (P/11) units wide. So this page loads the chart's own source, swaps in that width
// (and a height, for charts with a fixed one), and runs it in a fresh module. Margins, bar
// heights and font sizes stay in units, so everything grows together and the text stays legible.
//
// Nothing here changes the chart files or the pages that use them: the swaps happen on a copy
// of the source in memory. paint.js is copied too, so the hand-drawn style can be toggled.

const BASE_FONT = 11;   // the charts' usual label size, in their own units

// Every export uses DM Sans. Web fonts do not load inside an SVG drawn as an image (the preview
// and the PNG), so the font files are embedded in each exported SVG as data URLs.
const FONT_FAMILY = `"DM Sans", sans-serif`;
const HATCH_COLOR = "#6e665c";   // "in storage" hatch lines in exports
const FONT_CSS_URL = "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap";

// Charts that can be exported. heights: which constant sets the height of each part
// ("*" = every part). Charts sized by their rows (bar charts) have no fixed height.
const CHARTS = [
  {file: "chart_q3.js",          id: "q3-chart",          label: "Q3 · Collection vs. on view (ribbon)", heights: {"*": "height"},
   // the right column sits at a fixed x; keep its label space (280 units) from the right edge instead
   patches: [
     ["const xRight = 620;", "const xRight = Math.max(width - 280, xLeft + colW + 120);"],
     // the columns are a fixed 460 tall; follow the chart height instead (keeping 100 for titles and padding)
     ["const colH = 460;", "const colH = Math.max(160, height - 100);"],
   ],
   minLayout: 740},   // 240 left labels + columns + ribbons + 280 right labels
  {file: "chart_q3.js",          id: "q3-chart",          label: "Q3 · Ribbon, compact (percents + color legend)", heights: {"*": "height"},
   // Export-only variant for narrow slots: the bars carry only their percentages, and a vertical
   // legend of small squares to the right maps color to region (or period).
   patches: [
     ["const xLeft = 240;", "const xLeft = 70;"],
     ["const xRight = 620;", [
       "const LEGEND_W = 178, LEGEND_ROW_H = 20;   // legend column on the right",
       "const xRight = Math.max(width - LEGEND_W - 116, xLeft + colW + 100);",
     ].join("\n")],
     ["const colH = 460;", "const colH = Math.max(230, height - 100);   // tall enough for an 11-entry legend"],
     ["    .text(p => `${p.d.name}  ${fmtPct(p.d.collectionShare)}`);", "    .text(p => fmtPct(p.d.collectionShare));"],
     ["    .text(p => `${fmtPct(p.d.onViewShare)}  ${p.d.name}`);", "    .text(p => fmtPct(p.d.onViewShare));"],
     ["  // hover\n", [
       "  // legend: a vertical list of small squares to the right of the chart, in stack order,",
       "  // centered on the columns",
       "  const legendX = xRight + colW + 80;",
       "  const legendTop = top + Math.max(0, (colH - rows.length * LEGEND_ROW_H) / 2) + 10;",
       "  const legend = labelLayer.append(\"g\").attr(\"class\", \"legend\");",
       "  rows.forEach((d, i) => {",
       "    const ly = legendTop + i * LEGEND_ROW_H;",
       "    legend.append(\"rect\").attr(\"x\", legendX).attr(\"y\", ly - 9).attr(\"width\", 11).attr(\"height\", 11)",
       "      .attr(\"fill\", color(d.name)).attr(\"stroke\", INK).attr(\"stroke-width\", 0.6);",
       "    legend.append(\"text\").attr(\"x\", legendX + 17).attr(\"y\", ly).attr(\"font-size\", 11).attr(\"fill\", INK)",
       "      .attr(\"font-weight\", d === star ? 700 : 400).text(d.name);",
       "  });",
       "",
       "  // hover\n",
     ].join("\n")],
   ],
   minLayout: 510},   // 70 left labels + columns + ribbons + right labels + 178 legend
  {file: "export_department_ribbon.js", id: "department-ribbon-chart", label: "Ribbon by department · Egyptian Art highlighted (poster only)",
   // colors: constants the page shows as color pickers (name in the source -> label)
   colors: {FOCUS_COLOR: "Egyptian Art", REST_COLOR: "Other departments"},
   heights: {"*": "height"}, minLayout: 760},   // 290 left labels + columns + ribbons + 310 right labels
  {file: "chart_q11.js",         id: "q11-chart",         label: "Q11 · Egyptian acquisition + field seasons", heights: {0: "pieHeight", 1: "seasonHeight"}, parts: ["Acquisition pie", "Field seasons"]},
  {file: "chart_q14.js",         id: "q14-chart",         label: "Q14 · Largest donors",
   topN: 15, patches: [
     ["  d3.csv(DONORS_PATH, d3.autoType),", "  d3.csv(DONORS_PATH, d3.autoType).then(rows => rows.slice(0, __TOP_N__)),"],
     // poster color: green on view
     ["const ON_VIEW_COLOR = PIGMENTS.ultramarine;", "const ON_VIEW_COLOR = PIGMENTS.verdigris;"],
   ]},
  {file: "chart_q13.js",         id: "q13-chart",         label: "Q13 · Burdick dot grid", parts: ["Maker legend", "Dot grid + on-view card"], defaultPart: 1,
   // the on-view label sits left of the card; put it on whichever side has more room
   patches: [
     ["const labelX = cardX - 12;", "const labelRight = width - (cardX + CARD_W) > cardX;\nconst labelX = labelRight ? cardX + CARD_W + 12 : cardX - 12;"],
     [`.attr("y", labelY)\n  .attr("text-anchor", "end")`, `.attr("y", labelY - 8)\n  .attr("text-anchor", labelRight ? "start" : "end")`],
     // two lines instead of one long one
     ["  .text(`The only one on view: ${onViewObject.title}`);",
      "  .text(\"The only one on view:\");\nlabel.append(\"tspan\").attr(\"x\", labelX).attr(\"dy\", 16).attr(\"font-size\", 13).attr(\"font-weight\", 600).text(onViewObject.title);"],
   ]},
  {file: "export_burdick_strip.js", id: "burdick-strip-chart", label: "Burdick strip · gray dots + one green (poster only)",
   heights: {"*": "height"}, dotSize: true, minLayout: 200, minHeight: 70},
  {file: "chart_q10.js",         id: "q10-chart",         label: "Q10 · Departments on view / Egypt origin"},
  {file: "chart_q9.js",          id: "q9-chart",          label: "Q9 · Donations and display",
   // topN: how many rows the data file holds (the most that can be shown)
   topN: 15, patches: [
     ["const donors = await d3.csv(DONORS_PATH, d3.autoType);", "const donors = (await d3.csv(DONORS_PATH, d3.autoType)).slice(0, __TOP_N__);"],
     ['  .text("Top 15 donors")', '  .text("Top __TOP_N__ donors")'],
     // poster color: green on view
     ["const ON_VIEW_COLOR = PIGMENTS.madder;", "const ON_VIEW_COLOR = PIGMENTS.verdigris;"],
   ]},
  {file: "chart_q12.js",         id: "q12-chart",         label: "Q12 · Acquisition sources, top artists"},
  {file: "chart_q5_modified.js", id: "q5_modified-chart", label: "Q5 (modified) · Artists treemap", heights: {"*": "height"}},
  {file: "chart_highlights.js",  id: "highlights-chart",  label: "Highlights on view"},
  {file: "chart_q1.js",          id: "q1-chart",          label: "Q1 · Region and time", heights: {"*": "height"}},
  {file: "chart_q2.js",          id: "q2-chart",          label: "Q2 · Population", heights: {"*": "height"}},
  {file: "chart_q4.js",          id: "q4-chart",          label: "Q4 · Color", heights: {"*": "height"}},
  {file: "chart_q5.js",          id: "q5-chart",          label: "Q5 · Artists treemap (original)", heights: {"*": "height"}},
  {file: "chart_q6.js",          id: "q6-chart",          label: "Q6 · Gender", heights: {"*": "height"}},
  {file: "chart_q7.js",          id: "q7-chart",          label: "Q7 · Size and material heatmaps", heights: {"*": "height"}},
];

// Styles copied from the page onto each exported element, so the file looks the same without style.css
const STYLE_PROPS = [
  "fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-linecap",
  "stroke-linejoin", "opacity", "font-family", "font-size", "font-weight", "font-style", "letter-spacing",
  "text-anchor", "dominant-baseline", "visibility",
];

const $ = id => document.getElementById(id);
const ui = {
  chart: $("chart"), part: $("part"), width: $("width"), height: $("height"), topN: $("topN"), topNRow: $("topNRow"), dotMm: $("dotMm"), dotRow: $("dotRow"), colorRow: $("colorRow"),
  pt: $("pt"), dpi: $("dpi"), bg: $("bg"), hand: $("hand"),
  dlSvg: $("dlSvg"), dlPng: $("dlPng"), readout: $("readout"), heightHint: $("heightHint"),
  preview: $("preview"), stage: $("stage"), status: $("status"), zoom: $("zoom"), ptSample: $("ptSample"),
};

CHARTS.forEach((c, i) => ui.chart.append(new Option(c.label, i)));

// ---------- Settings kept in the URL hash, so a reload keeps them ----------
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  const set = (el, key, prop = "value") => { if (p.has(key)) el[prop] = prop === "checked" ? p.get(key) === "1" : p.get(key); };
  set(ui.chart, "chart"); set(ui.topN, "n"); set(ui.dotMm, "dot"); set(ui.width, "w"); set(ui.height, "h"); set(ui.pt, "pt");
  set(ui.dpi, "dpi"); set(ui.bg, "bg"); set(ui.hand, "hand", "checked");
  return p.has("part") ? +p.get("part") : null;
}
function writeHash() {
  const colors = Object.fromEntries([...ui.colorRow.querySelectorAll("input")].map(i => [`c.${i.dataset.name}`, i.value]));
  const p = new URLSearchParams({
    ...colors,
    chart: ui.chart.value, n: ui.topN.value, dot: ui.dotMm.value, part: ui.part.value || 0, w: ui.width.value, h: ui.height.value, pt: ui.pt.value,
    dpi: ui.dpi.value, bg: ui.bg.value, hand: ui.hand.checked ? 1 : 0,
  });
  history.replaceState(null, "", `#${p}`);
}

// ---------- Loading a chart with a different layout size ----------
const sourceCache = new Map();
async function source(path) {
  if (!sourceCache.has(path)) {
    sourceCache.set(path, fetch(path).then(r => {
      if (!r.ok) throw new Error(`Could not load ${path}`);
      return r.text();
    }));
  }
  return sourceCache.get(path);
}

const paintUrls = new Map();
async function paintUrl(handDrawn) {
  if (!paintUrls.has(handDrawn)) {
    const text = (await source("/src/paint.js"))
      .replace(/export const HAND_DRAWN\s*=[^;]*;/, `export const HAND_DRAWN = ${handDrawn};`)
      // darker hatch lines for print (the site uses #a39b90, which washes out on paper)
      .replace('hatch ? "#a39b90" : fill', `hatch ? "${HATCH_COLOR}" : fill`);
    paintUrls.set(handDrawn, URL.createObjectURL(new Blob([text], {type: "text/javascript"})));
  }
  return paintUrls.get(handDrawn);
}

// The canvas in Q13 draws at devicePixelRatio; raise it so the dots stay sharp at the export DPI
let pixelRatio = window.devicePixelRatio || 1;
Object.defineProperty(window, "devicePixelRatio", {get: () => pixelRatio, configurable: true});

const state = {chart: null, designWidth: 900, layoutWidth: 900, parts: [], rendering: null};

function settings() {
  const num = (el, fallback) => Number.isFinite(+el.value) && +el.value > 0 ? +el.value : fallback;
  return {
    chart: CHARTS[+ui.chart.value],
    widthIn: num(ui.width, 10),
    heightIn: +ui.height.value > 0 ? +ui.height.value : null,   // blank = keep the chart's proportions
    fixHeight: +ui.height.value > 0,
    pt: num(ui.pt, 18),
    dpi: num(ui.dpi, 300),
    bg: ui.bg.value,
    hand: ui.hand.checked,
    colors: Object.fromEntries([...ui.colorRow.querySelectorAll("input")].map(i => [i.dataset.name, i.value])),
    dotMm: +ui.dotMm.value > 0 ? +ui.dotMm.value : 0.8,
    topN: Math.max(1, Math.min(CHARTS[+ui.chart.value].topN ?? Infinity, Math.round(+ui.topN.value) || 15)),
    part: pendingPart ?? (+ui.part.value || 0),   // a part from the URL applies before the parts are listed
  };
}

const unitPt = s => s.pt / BASE_FONT;                       // printed points per chart unit
const heightVar = (chart, part) => chart.heights?.[part] ?? chart.heights?.["*"] ?? null;

let renderCount = 0;
let latest = Promise.resolve();
function render() {
  latest = renderNow();
  return latest;
}
async function renderNow() {
  const s = settings();
  const n = ++renderCount;
  ui.status.textContent = "rendering…";

  let text = await source(`/src/${s.chart.file}`);
  const design = text.match(/\bconst width = (\d+(?:\.\d+)?);/);
  state.designWidth = design ? +design[1] : 900;
  state.layoutWidth = Math.max(200, Math.round(s.widthIn * 72 / unitPt(s)));

  text = text
    .replace(/from\s*["'][^"']*paint\.js[^"']*["']/g, `from "${await paintUrl(s.hand)}"`)
    .replace(/\bconst width = \d+(?:\.\d+)?;/g, `const width = ${state.layoutWidth};`);

  // color pickers: swap the chart's color constants
  for (const name of Object.keys(s.chart.colors ?? {})) {
    const value = s.colors[name];
    if (value) text = text.replace(new RegExp(`\\bconst ${name} = "#[0-9a-fA-F]{3,8}";`), `const ${name} = "${value}";`);
  }

  // dot spacing for the Burdick strip: millimetres on paper -> chart units
  if (s.chart.dotSize) {
    const units = (s.dotMm / 25.4 * 72) / unitPt(s);
    text = text.replace(/\bconst DOT_UNITS = [\d.]+;/, `const DOT_UNITS = ${units};`);
  }

  // patch = [find, replace] (first match) or [find, replace, "all"] (every match)
  for (const [find, replace, mode] of s.chart.patches ?? []) {
    const value = () => replace.replaceAll("__TOP_N__", String(s.topN));
    if (text.includes(find)) text = mode === "all" ? text.replaceAll(find, value) : text.replace(find, value);
    else console.warn(`Export patch for ${s.chart.file} no longer matches:`, find);
  }

  const hv = heightVar(s.chart, s.part);
  if (s.fixHeight && hv) {
    const units = Math.max(s.chart.minHeight ?? 120, Math.round(s.heightIn * 72 / unitPt(s)));
    text = text.replace(new RegExp(`\\bconst ${hv} = \\d+(?:\\.\\d+)?;`, "g"), `const ${hv} = ${units};`);
  }

  pixelRatio = Math.max(1, (s.widthIn * s.dpi) / state.layoutWidth);

  // make sure DM Sans is ready, so text is measured (label fitting, frame size) in the right font
  await Promise.all(["400", "600", "700"].map(w => document.fonts.load(`${w} 11px "DM Sans"`))).catch(() => {});

  // Fresh container with the id the chart looks for
  ui.stage.innerHTML = "";
  const container = document.createElement("div");
  container.id = s.chart.id;
  container.className = "chart";
  container.dataset.title = "";
  container.dataset.question = "";
  ui.stage.append(container);

  const url = URL.createObjectURL(new Blob([text], {type: "text/javascript"}));
  try {
    await import(url);
  } catch (err) {
    console.error(err);
    if (n === renderCount) ui.status.textContent = `error: ${err.message} (the layout may be too narrow; try a wider size or a smaller text size)`;
    return;
  } finally {
    URL.revokeObjectURL(url);
  }
  if (n !== renderCount) return;   // a newer render started meanwhile

  state.chart = s.chart;
  findParts(container, s);
  observe(container);
  await refresh();
}

// Parts: each SVG in the chart, plus a canvas with its overlay (Q13's dot grid) as one part
function findParts(container, s) {
  const canvasWraps = [...container.querySelectorAll("canvas")].map(c => c.parentElement);
  const svgs = [...container.querySelectorAll("svg")]
    .filter(svg => !canvasWraps.some(w => w.contains(svg)) && !svg.parentElement.closest("svg") && svg.viewBox.baseVal?.width);
  const parts = [...svgs, ...canvasWraps]
    .sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  state.parts = parts;

  const previous = ui.part.value;
  ui.part.innerHTML = "";
  parts.forEach((el, i) => {
    const vb = viewBoxOf(el);
    const name = s.chart.parts?.[i] ?? `Part ${i + 1}`;
    ui.part.append(new Option(`${name} (${Math.round(vb.width)}×${Math.round(vb.height)})`, i));
  });
  const wanted = pendingPart ?? (previous !== "" && state.lastChart === s.chart ? +previous : s.chart.defaultPart ?? 0);
  pendingPart = null;
  ui.part.value = Math.min(wanted, parts.length - 1);
  ui.part.disabled = parts.length < 2;
  state.lastChart = s.chart;
}

function viewBoxOf(el) {
  const svg = el.tagName.toLowerCase() === "svg" ? el : el.querySelector("svg");
  const vb = svg?.viewBox.baseVal;
  if (vb && vb.width) return {x: vb.x, y: vb.y, width: vb.width, height: vb.height};
  const c = el.querySelector("canvas");
  return {x: 0, y: 0, width: state.layoutWidth, height: c ? state.layoutWidth * c.height / c.width : state.layoutWidth};
}

// The chart's buttons redraw its SVG; refresh the preview when that happens
let observer = null, refreshTimer = null;
function observe(container) {
  observer?.disconnect();
  observer = new MutationObserver(() => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 250);
  });
  observer.observe(container, {subtree: true, childList: true, attributes: true, attributeFilter: ["d", "viewBox", "transform", "href"]});
}

// ---------- Building the exported SVG ----------
function inlineStyles(source, clone) {
  const from = [source, ...source.querySelectorAll("*")];
  const to = [clone, ...clone.querySelectorAll("*")];
  from.forEach((el, i) => {
    const target = to[i];
    if (!target) return;
    const cs = getComputedStyle(el);
    if (cs.display === "none") { target.setAttribute("display", "none"); return; }
    const style = STYLE_PROPS
      .map(p => `${p}:${p === "font-family" ? FONT_FAMILY : cs.getPropertyValue(p)}`)
      .join(";");
    target.setAttribute("style", style);
    target.removeAttribute("class");
  });
}

async function toDataUrl(href) {
  const blob = await fetch(new URL(href, document.baseURI)).then(r => r.blob());
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

// Grow the frame to take in labels that hang outside the chart's own viewBox (they would be cut off)
function fitContent(el, vb) {
  const svg = el.tagName.toLowerCase() === "svg" ? el : el.querySelector("svg");
  // measure only what is visible: hover rings and other opacity-0 helpers are set aside
  const hidden = [...svg.querySelectorAll("*")].filter(n => {
    const cs = getComputedStyle(n);
    return cs.opacity === "0" || cs.visibility === "hidden";
  });
  hidden.forEach(n => n.setAttribute("data-exp-display", n.style.display || "-"));
  hidden.forEach(n => { n.style.display = "none"; });
  let box;
  try { box = svg?.getBBox(); } catch { box = null; }
  hidden.forEach(n => {
    const d = n.getAttribute("data-exp-display");
    n.style.display = d === "-" ? "" : d;
    n.removeAttribute("data-exp-display");
  });
  if (!box || !box.width) return vb;
  // only grow for real overhang (content that just touches the edge, like hover areas, does not count)
  const over = 1, pad = 4;
  const left = box.x < vb.x - over, top = box.y < vb.y - over;
  const right = box.x + box.width > vb.x + vb.width + over, bottom = box.y + box.height > vb.y + vb.height + over;
  // charts that reserve room at the bottom (compact ribbon) can be cut to their content when no height is set
  if (state.chart?.trimBottom && !settings().fixHeight && !(left || top || right || bottom)) {
    const end = box.y + box.height + pad;
    if (end < vb.y + vb.height - over) return {...vb, height: end - vb.y};
  }
  if (!(left || top || right || bottom)) return vb;
  const x0 = left ? box.x - pad : vb.x, y0 = top ? box.y - pad : vb.y;
  const x1 = right ? box.x + box.width + pad : vb.x + vb.width;
  const y1 = bottom ? box.y + box.height + pad : vb.y + vb.height;
  return {x: x0, y: y0, width: x1 - x0, height: y1 - y0, grown: true};
}

const SVG_NS = "http://www.w3.org/2000/svg";

// @font-face rules for DM Sans (latin subset) with the font files inlined; fetched once
let embeddedFontCss = null;
function fontCss() {
  embeddedFontCss ??= (async () => {
    const css = await fetch(FONT_CSS_URL).then(r => r.text());
    // keep only the latin blocks: "/* latin */ @font-face { ... }"
    const blocks = [...css.matchAll(/\/\*\s*latin\s*\*\/\s*(@font-face\s*{[^}]*})/g)].map(m => m[1]);
    const files = new Map();
    for (const block of blocks) {
      const url = block.match(/url\(([^)]+)\)/)?.[1];
      if (url && !files.has(url)) files.set(url, toDataUrl(url));
    }
    const out = [];
    for (const block of blocks) {
      const url = block.match(/url\(([^)]+)\)/)?.[1];
      out.push(url ? block.replace(url, await files.get(url)) : block);
    }
    return out.join("\n");
  })().catch(err => {
    console.error("Could not embed DM Sans", err);
    embeddedFontCss = null;
    return "";
  });
  return embeddedFontCss;
}
async function buildSvg(s) {
  const el = state.parts[s.part];
  if (!el) throw new Error("Nothing to export yet");
  const vb = fitContent(el, viewBoxOf(el));
  let out;

  if (el.tagName.toLowerCase() === "svg") {
    out = el.cloneNode(true);
    inlineStyles(el, out);
  } else {
    // canvas + overlay: the canvas becomes an embedded image under the overlay's shapes
    out = document.createElementNS(SVG_NS, "svg");
    const canvas = el.querySelector("canvas");
    const img = document.createElementNS(SVG_NS, "image");
    img.setAttribute("href", canvas.toDataURL("image/png"));
    const area = viewBoxOf(el);   // the canvas covers the overlay's own viewBox
    img.setAttribute("x", area.x); img.setAttribute("y", area.y);
    img.setAttribute("width", area.width); img.setAttribute("height", area.height);
    img.setAttribute("preserveAspectRatio", "none");
    out.append(img);
    const overlay = el.querySelector("svg");
    if (overlay) {
      const copy = overlay.cloneNode(true);
      inlineStyles(overlay, copy);
      out.append(...copy.childNodes);
    }
  }

  out.setAttribute("xmlns", SVG_NS);
  out.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.width} ${vb.height}`);
  out.removeAttribute("style");
  out.style.overflow = "visible";
  out.querySelectorAll("title").forEach(t => t.remove());

  // Embed linked images so the file stands alone
  for (const img of out.querySelectorAll("image")) {
    const href = img.getAttribute("href") ?? img.getAttribute("xlink:href");
    if (href && !href.startsWith("data:")) img.setAttribute("href", await toDataUrl(href));
  }
  // Embed DM Sans so the file renders the same everywhere (also needed for the PNG)
  if (out.querySelector("text")) {
    const style = document.createElementNS(SVG_NS, "style");
    style.textContent = await fontCss();
    out.prepend(style);
  }

  // Links (Q13's card) are not useful in a print file
  out.querySelectorAll("a").forEach(a => a.replaceWith(...a.childNodes));

  if (s.bg !== "none") {
    const rect = document.createElementNS(SVG_NS, "rect");
    rect.setAttribute("x", vb.x); rect.setAttribute("y", vb.y);
    rect.setAttribute("width", vb.width); rect.setAttribute("height", vb.height);
    rect.setAttribute("fill", s.bg);
    out.prepend(rect);
  }

  const heightIn = s.widthIn * vb.height / vb.width;
  return {svg: out, vb, heightIn};
}

function serialize(svg, width, height) {
  const copy = svg.cloneNode(true);
  copy.setAttribute("width", width);
  copy.setAttribute("height", height);
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(copy)}`;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// ---------- Preview and readout ----------
// The preview is drawn at a fixed fraction of its printed size, so 18pt text looks the same
// on screen whatever the chart. ("Fit" shrinks every chart to the pane, which hides text size.)
const CSS_PX_PER_IN = 96;
function applyZoom(s, heightIn) {
  const zoom = ui.zoom.value;
  const sample = ui.ptSample;
  if (zoom === "fit") {
    ui.preview.style.width = "";
    ui.preview.style.maxWidth = "100%";
    ui.preview.style.maxHeight = "75vh";
    sample.style.display = "none";
    return;
  }
  const z = +zoom;
  ui.preview.style.maxWidth = "none";
  ui.preview.style.maxHeight = "none";
  ui.preview.style.width = `${s.widthIn * CSS_PX_PER_IN * z}px`;
  ui.preview.style.height = `${heightIn * CSS_PX_PER_IN * z}px`;
  sample.style.display = "";
  sample.style.fontSize = `${s.pt * CSS_PX_PER_IN / 72 * z}px`;
  sample.textContent = `${s.pt}pt text at this zoom: Jefferson R. Burdick`;
}

let previewUrl = null;
async function refresh() {
  // charts that draw after their data loads (Q7), or replace their SVGs, need their parts found again
  const container = ui.stage.firstElementChild;
  if (container && (!state.parts.length || state.parts.some(p => !container.contains(p)))) {
    findParts(container, settings());
  }
  const s = settings();
  if (!state.parts.length) { ui.status.textContent = "waiting for the chart to draw…"; return; }
  try {
    const {svg, vb, heightIn} = await buildSvg(s);
    const text = serialize(svg, `${s.widthIn}in`, `${heightIn}in`);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(new Blob([text], {type: "image/svg+xml"}));
    ui.preview.src = previewUrl;
    applyZoom(s, heightIn);
    ui.status.textContent = "";
    updateReadout(s, vb, heightIn);
  } catch (err) {
    console.error(err);
    ui.status.textContent = `error: ${err.message}`;
  }
}

function updateReadout(s, vb, heightIn) {
  const el = state.parts[s.part];
  const scale = s.widthIn * 72 / vb.width;   // printed points per unit for this part

  // Text sizes as they will print
  const sizes = new Map();
  el.querySelectorAll("text").forEach(t => {
    if (!t.textContent.trim() || getComputedStyle(t).display === "none") return;
    for (const node of [t, ...t.querySelectorAll("tspan")]) {
      if (![...node.childNodes].some(c => c.nodeType === Node.TEXT_NODE && c.textContent.trim())) continue;
      const px = parseFloat(getComputedStyle(node).fontSize);
      if (px) sizes.set(px, (sizes.get(px) ?? 0) + 1);
    }
  });
  const list = [...sizes.keys()].sort((a, b) => a - b);
  const pt = px => (px * scale).toFixed(1);
  const sizeLine = list.length
    ? list.map(px => `<span class="${px * scale < 14 ? "exp-warn" : ""}">${+px.toFixed(2)}→${pt(px)}pt</span>`).join(", ")
    : "no text in this part";

  const ratio = state.layoutWidth / state.designWidth;
  const hv = heightVar(state.chart, s.part);
  const lines = [
    `<b>Prints at</b> ${s.widthIn.toFixed(2)} × ${heightIn.toFixed(2)} in`,
    `<b>PNG</b> ${Math.round(s.widthIn * s.dpi)} × ${Math.round(heightIn * s.dpi)} px at ${s.dpi} DPI`,
    `<b>Text</b> (chart size → printed): ${sizeLine}`,
    `<b>Layout width</b> ${state.layoutWidth} units (chart designed for ${state.designWidth}, so text and margins are ×${(1 / ratio).toFixed(2)} relative to the chart)`,
  ];
  if (vb.grown) {
    lines.push(`Frame grown to fit labels that overhang the chart, so text prints slightly smaller than set.`);
  }
  const minLayout = state.chart.minLayout ?? 0.7 * state.designWidth;
  if (state.layoutWidth < minLayout) {
    const needIn = minLayout * unitPt(s) / 72;
    const fitPt = BASE_FONT * s.widthIn * 72 / minLayout;
    lines.push(`<span class="exp-warn">Too narrow for this chart at ${s.pt}pt, so labels will crowd or overlap. ` +
      `It needs about <b>${needIn.toFixed(1)} in</b> wide at ${s.pt}pt, or at ${s.widthIn} in wide, a text size of about <b>${Math.floor(fitPt)}pt</b>.</span>`);
  }
  if (s.fixHeight && !hv) {
    lines.push(`<span class="exp-warn">Height is ignored for this part: it comes from its rows. Change the width or text size instead.</span>`);
  } else if (s.fixHeight && hv && Math.abs(heightIn - s.heightIn) > 0.05) {
    lines.push(`<span class="exp-warn">Height came out ${heightIn.toFixed(2)} in, not ${s.heightIn} in: this part's height is partly set by its content.</span>`);
  }
  const dotUnits = +ui.stage.firstElementChild?.dataset.dotUnits;
  if (dotUnits) {
    const mm = dotUnits * scale / 72 * 25.4;
    lines.splice(2, 0, `<b>Dots</b> ${mm.toFixed(2)} mm apart${s.fixHeight ? " (sized to fill the height)" : ""}`);
  }
  ui.readout.innerHTML = lines.join("<br>");

  ui.heightHint.textContent = hv
    ? "Leave height blank to keep the chart's own proportions."
    : "This part's height comes from its rows, so only the width can be set.";
  ui.height.disabled = !hv;
  ui.height.placeholder = hv ? "auto" : "from rows";
}

// ---------- Downloads ----------
function fileName(s, ext) {
  const name = s.chart.file.replace(/^chart_|\.js$/g, "");
  return `${name}-part${s.part + 1}-${s.widthIn}x-${s.pt}pt.${ext}`;
}

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Apply any change still waiting on its debounce, then wait for that render
async function ready() {
  if (renderTimer) { clearTimeout(renderTimer); renderTimer = null; render(); }
  await latest;
}

ui.dlSvg.addEventListener("click", async () => {
  await ready();
  const s = settings();
  const {svg, heightIn} = await buildSvg(s);
  download(new Blob([serialize(svg, `${s.widthIn}in`, `${heightIn.toFixed(3)}in`)], {type: "image/svg+xml"}), fileName(s, "svg"));
});

ui.dlPng.addEventListener("click", async () => {
  await ready();
  const s = settings();
  ui.status.textContent = "making PNG…";
  const {svg, heightIn} = await buildSvg(s);
  const w = Math.round(s.widthIn * s.dpi), h = Math.round(heightIn * s.dpi);
  const url = URL.createObjectURL(new Blob([serialize(svg, w, h)], {type: "image/svg+xml"}));
  try {
    const img = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d").drawImage(img, 0, 0, w, h);   // transparent unless a background was chosen
    canvas.toBlob(blob => {
      download(blob, fileName(s, "png"));
      ui.status.textContent = "";
    }, "image/png");
  } catch (err) {
    console.error(err);
    ui.status.textContent = "PNG failed (try a lower DPI)";
  } finally {
    URL.revokeObjectURL(url);
  }
});

// ---------- Wiring ----------
let renderTimer = null;
const scheduleRender = (delay = 300) => {
  writeHash();
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => { renderTimer = null; render(); }, delay);
};

ui.chart.addEventListener("change", () => { ui.part.value = ""; scheduleRender(); });
// number boxes update while typing (after a short pause), not only when the box loses focus
[ui.width, ui.pt].forEach(el => el.addEventListener("input", () => scheduleRender(600)));
ui.hand.addEventListener("change", () => scheduleRender());
ui.topN.addEventListener("input", () => scheduleRender(400));
// Color pickers for charts that list colors; defaults come from the chart's own source
async function buildColorPickers() {
  const chart = CHARTS[+ui.chart.value];
  const names = Object.keys(chart.colors ?? {});
  ui.colorRow.innerHTML = "";
  ui.colorRow.hidden = !names.length;
  if (!names.length) return;
  const src = await source(`/src/${chart.file}`);
  const saved = new URLSearchParams(location.hash.slice(1));
  for (const name of names) {
    const fallback = src.match(new RegExp(`\\bconst ${name} = "(#[0-9a-fA-F]{6})"`))?.[1] ?? "#888888";
    const label = document.createElement("label");
    label.className = "inline";
    const input = document.createElement("input");
    input.type = "color";
    input.dataset.name = name;
    input.dataset.default = fallback;
    input.value = saved.get(`c.${name}`) ?? fallback;
    input.addEventListener("input", () => scheduleRender(250));
    label.append(input, ` ${chart.colors[name]}`);
    ui.colorRow.append(label);
  }
  const reset = document.createElement("button");
  reset.type = "button";
  reset.textContent = "Reset colors";
  reset.addEventListener("click", () => {
    ui.colorRow.querySelectorAll("input").forEach(i => { i.value = i.dataset.default; });
    scheduleRender();
  });
  ui.colorRow.append(reset);
}

function showTopN() {
  const chart = CHARTS[+ui.chart.value];
  ui.topNRow.hidden = !chart.topN;
  if (chart.topN) ui.topN.max = chart.topN;
  ui.dotRow.hidden = !chart.dotSize;
}
ui.dotMm.addEventListener("input", () => scheduleRender(400));
ui.chart.addEventListener("change", showTopN);
ui.chart.addEventListener("change", async () => { await buildColorPickers(); scheduleRender(); });
ui.height.addEventListener("input", () => scheduleRender(600));
ui.zoom.addEventListener("change", () => refresh());
ui.part.addEventListener("change", () => {
  writeHash();
  // a part with its own height constant needs a new layout; otherwise just re-export
  if (+ui.height.value > 0 && heightVar(state.chart, +ui.part.value)) scheduleRender();
  else refresh();
});
[ui.bg, ui.dpi].forEach(el => el.addEventListener("change", () => { writeHash(); refresh(); }));
// dpi also sets the Q13 canvas resolution
ui.dpi.addEventListener("change", () => { if (state.parts.some(p => p.querySelector?.("canvas"))) scheduleRender(); });

let pendingPart = readHash();
showTopN();
buildColorPickers().then(render);
