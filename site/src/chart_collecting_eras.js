// Collecting Eras: Mirrored "Above Ground vs. Buried" Area Chart (1870s-2020s)
// Data: collecting_eras.csv, collecting_eras_departments.csv (made by src/collecting_eras.py)

import {PIGMENTS, INK, INK_2, GRAPHITE, roughSvg, roughRect, roughLine} from "./paint.js";
import {isNarrow, onScrub, wipe} from "./scroll.js";

const DATA_PATH = "/data/collecting_eras.csv";
const DEPT_PATH = "/data/collecting_eras_departments.csv";

const width = isNarrow ? 340 : 960;
const height = isNarrow ? 560 : 540;
const margin = isNarrow ? {top: 112, right: 8, bottom: 76, left: 34} : {top: 78, right: 36, bottom: 76, left: 66};
const w = width - margin.left - margin.right;
const h = height - margin.top - margin.bottom;

const CHART_ID = "collecting-eras-chart";
const TITLE = "Collecting Eras: Above Ground vs. Buried (1870s–2020s)";
const QUESTION = "When did the Met acquire what is on view today, and how did its collecting strategy change?";

const ON_VIEW_COLOR = PIGMENTS.verdigris;
const ON_VIEW_STROKE = "#146b53";
const CALLOUT_COLOR = "#9a9082";

const METHOD_ORDER = ["MMA excavations", "Purchase", "Gift", "Bequest", "Other"];
const METHOD_COLORS = {
  "MMA excavations": PIGMENTS.ochre,
  "Purchase": PIGMENTS.ultramarine,
  "Gift": PIGMENTS.madder,
  "Bequest": PIGMENTS.verdigris,
  "Other": GRAPHITE,
};

const DEPT_ORDER = [
  "Egyptian Art",
  "Greek and Roman Art",
  "European Sculpture and Decorative Arts",
  "Asian Art",
  "Drawings and Prints",
  "Photographs",
  "Costume Institute",
  "Other departments",
];
const DEPT_SHORT = {
  "European Sculpture and Decorative Arts": "Eur. Sculpture & Dec. Arts",
};
const DEPT_COLORS = {
  "Egyptian Art": PIGMENTS.ochre,
  "Greek and Roman Art": PIGMENTS.vermilion,
  "European Sculpture and Decorative Arts": PIGMENTS.ultramarine,
  "Asian Art": PIGMENTS.verdigris,
  "Drawings and Prints": PIGMENTS.madder,
  "Photographs": PIGMENTS.indigo,
  "Costume Institute": PIGMENTS.cerulean,
  "Other departments": GRAPHITE,
};

const ERAS = [
  {label: "Founding", start: 1870, end: 1900},
  {label: "Gallery-building", start: 1910, end: 1930},
  {label: "Paper & Burdick", start: 1940, end: 1960},
  {label: "Gifts & mega-archives", start: 1970, end: 2020},
];

const SPIKE_NOTES = {
  1910: "1917 Morgan gift & MMA Egypt",
  1960: "1963 Burdick gift (38.8k)",
  1990: "1994 Walker Evans Archive (8.0k)",
  2000: "2009 Brooklyn Museum Costume (7.9k)",
  2010: "2011 Bothmer Greek fragments (16.3k)",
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

// Controls
const controls = container.append("div")
  .style("display", "flex")
  .style("flex-wrap", "wrap")
  .style("justify-content", "center")
  .style("align-items", "center")
  .style("gap", "10px")
  .style("margin-bottom", "6px");

let mode = "display"; // "display" | "method" | "department"

const displayBtn = controls.append("button")
  .text("Above ground vs. Buried")
  .on("click", () => { mode = "display"; updateControls(); draw(); });

const methodBtn = controls.append("button")
  .text("By acquisition method")
  .on("click", () => { mode = "method"; updateControls(); draw(); });

const deptBtn = controls.append("button")
  .text("By department")
  .on("click", () => { mode = "department"; updateControls(); draw(); });

function updateControls() {
  for (const [btn, active] of [
    [displayBtn, mode === "display"],
    [methodBtn, mode === "method"],
    [deptBtn, mode === "department"],
  ]) {
    btn.style("font-weight", active ? 700 : 400)
      .style("background", active ? "var(--pressed)" : null);
  }
}

// SVG
const svg = container.append("svg")
  .attr("viewBox", `0 0 ${width} ${height}`)
  .classed("fits", isNarrow);
const rc = roughSvg(svg.node());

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

const [rawMethod, rawDept] = await Promise.all([
  d3.csv(DATA_PATH, d3.autoType),
  d3.csv(DEPT_PATH, d3.autoType),
]);
const fmtNum = d3.format(",");
const fmtPct = d3.format(".1%");

function buildDecades() {
  const mRows = rawMethod.filter(d => d.scope === "All departments");
  const byDecadeM = d3.group(mRows, d => d.decade);
  const byDecadeD = d3.group(rawDept, d => d.decade);
  const decadeList = [...byDecadeM.keys()].sort((a, b) => a - b);

  return decadeList.map(decade => {
    const mItems = byDecadeM.get(decade) ?? [];
    const byM = new Map(mItems.map(d => [d.method, d]));
    const dItems = byDecadeD.get(decade) ?? [];
    const byD = new Map(dItems.map(d => [d.department, d]));

    const objects = d3.sum(mItems, d => d.objects);
    const onView = d3.sum(mItems, d => d.on_view);
    const entry = {
      decade,
      label: `${decade}s`,
      objects,
      onView,
      inStorage: objects - onView,
      rate: objects > 0 ? onView / objects : 0,
      methods: [],
      departments: [],
    };
    for (const m of METHOD_ORDER) {
      const r = byM.get(m);
      const ov = r ? r.on_view : 0;
      const tot = r ? r.objects : 0;
      const st = tot - ov;
      entry.methods.push({name: m, objects: tot, onView: ov, inStorage: st});
      entry[`m_ov_${m}`] = ov;
      entry[`m_st_${m}`] = st;
    }
    for (const dept of DEPT_ORDER) {
      const r = byD.get(dept);
      const ov = r ? r.on_view : 0;
      const tot = r ? r.objects : 0;
      const st = tot - ov;
      entry.departments.push({name: dept, objects: tot, onView: ov, inStorage: st});
      entry[`d_ov_${dept}`] = ov;
      entry[`d_st_${dept}`] = st;
    }
    return entry;
  });
}

const decades = buildDecades();

function draw() {
  g.selectAll("*").remove();
  hideTooltip();

  const x = d3.scaleLinear()
    .domain([1870, 2020])
    .range([14, w - 14]);

  // Shared truthful scale: 1 px = same object count above and below the gallery floor
  const y = d3.scaleLinear()
    .domain([-82000, 15000])
    .range([h, 0]);

  const floorY = y(0);

  // Horizontal gridlines & left y-axis
  const yTicks = [10000, 0, -20000, -40000, -60000, -80000];
  const gridLayer = g.append("g").attr("class", "grid");
  for (const t of yTicks) {
    const ty = y(t);
    if (t !== 0) {
      roughLine(gridLayer, 0, ty, w, ty, {color: "#d4cec4", width: 0.6});
    }
    gridLayer.append("text")
      .attr("x", -10)
      .attr("y", ty)
      .attr("dy", "0.35em")
      .attr("text-anchor", "end")
      .attr("font-size", 10)
      .attr("fill", t > 0 ? ON_VIEW_STROKE : INK_2)
      .text(t === 0 ? "0" : d3.format("~s")(Math.abs(t)));
  }

  roughLine(gridLayer, 0, 0, 0, h, {color: GRAPHITE, width: 0.9});

  if (!isNarrow) g.append("text")
    .attr("class", "axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -h / 2)
    .attr("y", -48)
    .attr("text-anchor", "middle")
    .attr("font-size", 11)
    .attr("fill", INK_2)
    .text("Objects acquired per decade");

  // Bottom x-axis (decades + era brackets)
  const xAxis = g.append("g")
    .attr("class", "axis x-axis")
    .attr("transform", `translate(0,${h})`);
  roughLine(xAxis, 0, 0, w, 0, {color: GRAPHITE, width: 0.8});

  xAxis.selectAll("text")
    .data(decades)
    .join("text")
      .attr("x", d => x(d.decade))
      .attr("y", 18)
      .attr("text-anchor", "middle")
      .attr("font-size", 10.5)
      .attr("fill", INK_2)
      .text((d, i) => isNarrow && i % 3 ? "" : d.decade === 2020 ? isNarrow ? "2020s" : "2020–26" : d.label);

  const eraGroup = g.append("g").attr("class", "era-brackets");
  const eraLabel = era => !isNarrow ? [era.label]
    : {"Gallery-building": ["Gallery-", "building"], "Paper & Burdick": ["Paper &", "Burdick"]}[era.label] ?? [era.label];
  for (const era of ERAS) {
    const x0 = x(era.start) - (isNarrow ? 6 : 10);
    const x1 = x(era.end) + (isNarrow ? 6 : 10);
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
      .selectAll("tspan").data(eraLabel(era)).join("tspan")
        .attr("x", (x0 + x1) / 2).attr("dy", (_, i) => i ? 11 : 0)
        .text(line => line);
  }

  // Area layers
  const areaLayer = g.append("g").attr("class", "areas");

  if (mode === "display") {
    const aboveArea = d3.area()
      .x(d => x(d.decade))
      .y0(floorY)
      .y1(d => y(d.onView))
      .curve(d3.curveMonotoneX);

    const belowArea = d3.area()
      .x(d => x(d.decade))
      .y0(floorY)
      .y1(d => y(-d.inStorage))
      .curve(d3.curveMonotoneX);

    const belowPathD = belowArea(decades);
    const abovePathD = aboveArea(decades);

    areaLayer.append("path")
      .attr("d", belowPathD)
      .attr("fill", "#e8e0d2")
      .attr("fill-opacity", 0.5);

    areaLayer.append(() => rc.path(belowPathD, {
      fill: "#9e9588",
      fillStyle: "hachure",
      hachureAngle: -45,
      hachureGap: 6,
      fillWeight: 0.75,
      stroke: INK_2,
      strokeWidth: 1.1,
      roughness: 0.4,
      seed: 11,
    }));

    areaLayer.append("path")
      .attr("d", abovePathD)
      .attr("fill", ON_VIEW_COLOR)
      .attr("fill-opacity", 0.88)
      .attr("stroke", ON_VIEW_STROKE)
      .attr("stroke-width", 1.6);

    areaLayer.selectAll("circle.ov-dot")
      .data(decades)
      .join("circle")
        .attr("class", "ov-dot")
        .attr("cx", d => x(d.decade))
        .attr("cy", d => y(d.onView))
        .attr("r", 2.3)
        .attr("fill", ON_VIEW_STROKE);
  } else {
    const isDept = mode === "department";
    const order = isDept ? DEPT_ORDER : METHOD_ORDER;
    const colors = isDept ? DEPT_COLORS : METHOD_COLORS;
    const prefix = isDept ? "d" : "m";

    const aboveStack = d3.stack()
      .keys(order.map(k => `${prefix}_ov_${k}`))
      (decades);

    const belowStack = d3.stack()
      .keys(order.map(k => `${prefix}_st_${k}`))
      (decades);

    const aboveGen = d3.area()
      .x(d => x(d.data.decade))
      .y0(d => y(d[0]))
      .y1(d => y(d[1]))
      .curve(d3.curveMonotoneX);

    const belowGen = d3.area()
      .x(d => x(d.data.decade))
      .y0(d => y(-d[0]))
      .y1(d => y(-d[1]))
      .curve(d3.curveMonotoneX);

    for (let i = 0; i < order.length; i++) {
      const k = order[i];
      areaLayer.append("path")
        .datum(belowStack[i])
        .attr("class", "ribbon-band")
        .attr("data-key", k)
        .attr("d", belowGen)
        .attr("fill", colors[k])
        .attr("fill-opacity", 0.65)
        .attr("stroke", "#faf6ee")
        .attr("stroke-width", 0.6);

      areaLayer.append("path")
        .datum(aboveStack[i])
        .attr("class", "ribbon-band")
        .attr("data-key", k)
        .attr("d", aboveGen)
        .attr("fill", colors[k])
        .attr("fill-opacity", 0.92)
        .attr("stroke", "#faf6ee")
        .attr("stroke-width", 0.5);
    }
  }

  // Prominent Gallery Floor line at y = 0
  g.append("line")
    .attr("x1", 0).attr("y1", floorY)
    .attr("x2", w).attr("y2", floorY)
    .attr("stroke", INK)
    .attr("stroke-width", 1.5);

  if (!isNarrow) g.append("text")
    .attr("x", 10)
    .attr("y", floorY - 8)
    .attr("font-size", 10)
    .attr("font-weight", 700)
    .attr("fill", mode === "display" ? ON_VIEW_STROKE : INK)
    .text("▲ On view today");

  if (!isNarrow) g.append("text")
    .attr("x", 10)
    .attr("y", floorY + 14)
    .attr("font-size", 10)
    .attr("font-weight", 700)
    .attr("fill", INK_2)
    .text("▼ Buried in storage");

  // Milestone pins
  const pins = g.append("g").attr("class", "callouts");

  function addPin(decade, side, targetY, text, anchor = "middle", dx = 0) {
    const d = decades.find(r => r.decade === decade);
    if (!d) return;
    const cx = x(decade);
    const edgeY = side === "above" ? y(d.onView) : y(-d.inStorage);
    const stemStart = side === "above" ? edgeY - 3 : edgeY + 3;
    const stemEnd = side === "above" ? targetY + 4 : targetY - 11;
    const pin = pins.append("g").datum(decade);
    pin.append("line")
      .attr("x1", cx).attr("y1", stemStart)
      .attr("x2", cx).attr("y2", stemEnd)
      .attr("stroke", CALLOUT_COLOR)
      .attr("stroke-width", 1.15);
    pin.append("circle")
      .attr("cx", cx).attr("cy", stemStart).attr("r", 2.3)
      .attr("fill", CALLOUT_COLOR);
    pin.append("text")
      .attr("x", cx + dx)
      .attr("y", targetY)
      .attr("text-anchor", anchor)
      .attr("font-size", 9.8)
      .attr("font-weight", decade === 1910 || decade === 1960 ? 600 : 400)
      .attr("fill", decade === 1910 && mode === "display" ? ON_VIEW_STROKE : INK_2)
      .text(text);
  }

  addPin(1910, "above", -2, "1910s peak: 10.4k on view (26.7%)", "start", -12);
  if (isNarrow) {
    addPin(1960, "below", h - 8, "1963 Burdick", "middle", 0);
    addPin(1990, "below", h - 62, "1994 Evans", "middle", 0);
    addPin(2000, "below", h - 34, "2009 Brooklyn", "middle", 4);
    addPin(2010, "below", h - 8, "2011 Bothmer", "end", 26);
  } else {
    addPin(1960, "below", h - 10, "1963 Burdick (38.8k)", "middle", 0);
    addPin(1990, "below", y(-24645) + 42, "1994 Walker Evans", "end", -6);
    addPin(2000, "below", y(-29464) + 90, "2009 Brooklyn Costume", "middle", 0);
    addPin(2010, "below", y(-38266) + 36, "2011 Bothmer", "start", -4);
  }

  // Legend (top-left above plot area; wraps neatly to 2 rows for departments)
  const legend = g.append("g")
    .attr("class", "legend")
    .attr("transform", `translate(0, ${-margin.top + 12})`);

  function highlightKey(key) {
    areaLayer.selectAll("path.ribbon-band")
      .attr("opacity", function () {
        if (!key) return 1;
        return this.getAttribute("data-key") === key ? 1 : 0.16;
      });
  }

  if (mode === "display") {
    const items = [
      {label: "On view today (above gallery floor)", style: {fill: ON_VIEW_COLOR}},
      {label: "Buried in storage (below gallery floor)", style: {hatch: true}},
    ];
    let lx = 0;
    for (const [i, item] of items.entries()) {
      const ig = legend.append("g").attr("transform", isNarrow ? `translate(${-margin.left + 4}, ${8 + i * 18})` : `translate(${lx}, 8)`);
      roughRect(ig, 0, 0, 16, 10, item.style);
      ig.append("text")
        .attr("x", 22).attr("y", 5).attr("dy", "0.35em")
        .attr("font-size", 10.5)
        .attr("fill", INK)
        .text(item.label);
      lx += item.label.length * 6.0 + 40;
    }
  } else if (mode === "method") {
    let lx = 0;
    for (const [i, m] of METHOD_ORDER.entries()) {
      const ig = legend.append("g")
        .attr("transform", isNarrow ? `translate(${-margin.left + 4 + (i % 2) * 165}, ${8 + Math.floor(i / 2) * 18})` : `translate(${lx}, 8)`)
        .style("cursor", "pointer")
        .on("mouseenter", () => highlightKey(m))
        .on("mouseleave", () => highlightKey(null));
      roughRect(ig, 0, 0, 14, 10, {fill: METHOD_COLORS[m], stroke: METHOD_COLORS[m]});
      ig.append("text")
        .attr("x", 20).attr("y", 5).attr("dy", "0.35em")
        .attr("font-size", 10.5)
        .attr("fill", INK)
        .text(m);
      lx += m.length * 6.4 + 36;
    }
  } else {
    // 2 rows of 4 departments (hover legend item to isolate its ribbon)
    const colWidths = [155, 195, 220, 180];
    DEPT_ORDER.forEach((dept, idx) => {
      const row = Math.floor(idx / 4);
      const col = idx % 4;
      const lx = colWidths.slice(0, col).reduce((a, b) => a + b, 0);
      const ly = row * 20;
      const ig = legend.append("g")
        .attr("transform", isNarrow ? `translate(${-margin.left + 4 + (idx % 2) * 165}, ${Math.floor(idx / 2) * 18})` : `translate(${lx}, ${ly})`)
        .style("cursor", "pointer")
        .on("mouseenter", () => highlightKey(dept))
        .on("mouseleave", () => highlightKey(null));
      roughRect(ig, 0, 0, 13, 10, {fill: DEPT_COLORS[dept], stroke: DEPT_COLORS[dept]});
      ig.append("text")
        .attr("x", 18).attr("y", 5).attr("dy", "0.35em")
        .attr("font-size", 10)
        .attr("fill", INK)
        .text(DEPT_SHORT[dept] ?? dept);
    });
  }

  // Interactive hover crosshair & highlight dots
  const focus = g.append("g").style("display", "none");
  const focusLine = focus.append("line")
    .attr("y1", 0).attr("y2", h)
    .attr("stroke", CALLOUT_COLOR)
    .attr("stroke-width", 1.1)
    .attr("stroke-dasharray", "3,3");
  const focusTop = focus.append("circle")
    .attr("r", 4).attr("fill", ON_VIEW_STROKE)
    .attr("stroke", "#faf6ee").attr("stroke-width", 1.4);
  const focusBot = focus.append("circle")
    .attr("r", 4).attr("fill", INK_2)
    .attr("stroke", "#faf6ee").attr("stroke-width", 1.4);

  const step = x(1880) - x(1870);
  g.append("g").attr("class", "hover-bands")
    .selectAll("rect")
    .data(decades)
    .join("rect")
      .attr("x", d => x(d.decade) - step / 2)
      .attr("y", 0)
      .attr("width", step)
      .attr("height", h)
      .attr("fill", "transparent")
      .on("mouseenter", (event, d) => {
        focus.style("display", null);
        const cx = x(d.decade);
        focusLine.attr("x1", cx).attr("x2", cx);
        focusTop.attr("cx", cx).attr("cy", y(d.onView));
        focusBot.attr("cx", cx).attr("cy", y(-d.inStorage));
      })
      .on("mousemove", (event, d) => {
        const title = d.decade === 2020 ? "2020–2026" : d.label;
        const note = SPIKE_NOTES[d.decade] ? `<br><i>${SPIKE_NOTES[d.decade]}</i>` : "";
        if (mode === "display") {
          showTooltip(event,
            `<b>${title}</b> (${fmtNum(d.objects)} acquired)<br>` +
            `On view today: <b>${fmtNum(d.onView)}</b> (${fmtPct(d.rate)})<br>` +
            `In storage: ${fmtNum(d.inStorage)}${note}`
          );
        } else if (mode === "method") {
          const breakdown = d.methods
            .filter(m => m.objects > 0)
            .map(m => `${m.name}: ${fmtNum(m.objects)} (${fmtNum(m.onView)} on view)`)
            .join("<br>");
          showTooltip(event,
            `<b>${title}</b> (${fmtNum(d.objects)} acquired; ${fmtPct(d.rate)} on view)<br>${breakdown}${note}`
          );
        } else {
          const topDepts = [...d.departments]
            .filter(item => item.objects > 0)
            .sort((a, b) => b.objects - a.objects)
            .slice(0, 5)
            .map(item => `${DEPT_SHORT[item.name] ?? item.name}: ${fmtNum(item.objects)} (${fmtNum(item.onView)} on view)`)
            .join("<br>");
          showTooltip(event,
            `<b>${title}</b> (${fmtNum(d.objects)} acquired; ${fmtPct(d.rate)} on view)<br>${topDepts}${note}`
          );
        }
      })
      .on("mouseleave", () => {
        focus.style("display", "none");
        hideTooltip();
      });
}

updateControls();
draw();

// Scrolling runs the decades from left to right; each milestone appears as its decade is reached
const sweepYears = wipe(g.select(".areas"), 0, -margin.top, w, height);
onScrub(svg.node(), t => {
  sweepYears(t);
  g.selectAll(".callouts > g").attr("opacity", decade => t === 1 || (decade - 1870) / 150 < t - 0.02 ? 1 : 0);
}, {to: 0.15});
