// Q9: Donations and display
// Data: q9_donors.csv, q9_methods.csv (made by src/acquisitions.py)
//

import {PIGMENTS, INK, INK_2, roughRect, roughAxis} from "./paint.js";
import {isNarrow, onScrub, traceDown, phase, easeInOut} from "./scroll.js";

// Data
const DONORS_PATH = "/data/q9_donors.csv";
const METHODS_PATH = "/data/q9_methods.csv";

// Chart size
const width = isNarrow ? 340 : 1000;
const rowHeight = isNarrow ? 46 : 30;     // phones: name and count sit above the bar
const margin = isNarrow ? {top: 30, right: 8, bottom: 46, left: 4} : {top: 40, right: 210, bottom: 60, left: 230};

// Inner Dimensions
const w = width - margin.left - margin.right;

// Page text
const CHART_ID = "q9-chart";
const TITLE = "Donations and display";
const QUESTION = "Do the largest donations to the Met end up on display?";

// On view is painted, in storage is hatched
const ON_VIEW_COLOR = PIGMENTS.madder;      // each new bar chart has its own pigment

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(container.attr("data-title") ?? TITLE);

container.append("p")
  .attr("class", "question")
  .text(container.attr("data-question") ?? QUESTION);

// Buttons
const controls = container.append("div")
  .style("display", "flex")
  .style("justify-content", "center")
  .style("gap", "10px");

const donorsBtn = controls.append("button")
  .text("Top 15 donors")
  .on("click", () => {
    draw(donors, "donor");
    setActive(donorsBtn);
  });

const methodsBtn = controls.append("button")
  .text("How objects were acquired")
  .on("click", () => {
    draw(methods, "method");
    setActive(methodsBtn);
  });

function setActive(btn) {
  controls.selectAll("button")
    .style("font-weight", 400)
    .style("background", null);
  btn.style("font-weight", 700)
    .style("background", "var(--pressed)");
}

// SVG
const svg = container
  .append("svg")
  .classed("fits", isNarrow);

const g = svg.append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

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

// Load Data
const donors = await d3.csv(DONORS_PATH, d3.autoType);
const methods = await d3.csv(METHODS_PATH, d3.autoType);
console.table(donors.slice(0, 10));

// Number formats
const format = d3.format(",");

// Share on view, with "<0.1%" for tiny shares so they don't read as zero
function share(d) {
  const s = d.on_view / d.objects;
  return s > 0 && s < 0.001 ? "<0.1%" : d3.format(".1%")(s);
}

// Draw Function

function draw(rows, kind) {
  g.selectAll("*").remove();
  hideTooltip();

  const h = rows.length * rowHeight;
  svg.attr("viewBox", `0 0 ${width} ${h + margin.top + margin.bottom}`);

  // Scales
  const x = d3.scaleLinear()
    .domain([0, d3.max(rows, d => d.objects)])
    .range([0, w])
    .nice();

  const y = d3.scaleBand()
    .domain(rows.map(d => d[kind]))
    .range([0, h])
    .paddingInner(isNarrow ? 0.7 : 0.25)
    .paddingOuter(isNarrow ? 0.55 : 0.25);

  // x axis
  roughAxis(
    g.append("g")
      .attr("class", "axis x-axis")
      .attr("transform", `translate(0,${h})`),
    x, "bottom",
    {ticks: 5, format: d3.format("~s"), gridLength: h}
  );

  g.append("text")
    .attr("class", "axis-label")
    .attr("x", w / 2)
    .attr("y", h + 40)
    .attr("text-anchor", "middle")
    .attr("font-size", 12)
    .text(kind === "donor" ? "Objects given" : "Objects");

  // Row labels: the donor's name, and the department holding most of their gift
  const labels = g.append("g")
    .selectAll("text")
    .data(rows)
    .join("text")
      .attr("x", isNarrow ? 0 : -10)
      .attr("y", d => y(d[kind]) + (isNarrow ? -17 : y.bandwidth() / 2))
      .attr("text-anchor", isNarrow ? "start" : "end")
      .attr("font-size", 11);

  labels.append("tspan")
    .attr("dy", isNarrow ? 0 : kind === "donor" ? "-0.15em" : "0.35em")
    .attr("font-weight", 600)
    .text(d => d[kind]);

  if (kind === "donor" && !isNarrow) {
    labels.append("tspan")
      .attr("x", -10)
      .attr("dy", "1.1em")
      .attr("font-size", 9)
      .attr("fill", INK_2)
      .text(d => d.department);
  }

  // Bars, painted on view, hatched in storage
  const bars = g.append("g").attr("class", "bars");

  for (const d of rows) {
    const bar = bars.append("g").attr("class", "bar");
    const top = y(d[kind]);
    const barHeight = y.bandwidth();
    const onViewWidth = x(d.on_view);
    const totalWidth = x(d.objects);

    if (totalWidth - onViewWidth >= 1) {
      roughRect(bar, onViewWidth, top, totalWidth - onViewWidth, barHeight, {hatch: true});
    }
    if (onViewWidth >= 1) {
      roughRect(bar, 0, top, onViewWidth, barHeight, {fill: ON_VIEW_COLOR});
    }

    // Value label at the end of the bar
    g.append("text")
      .attr("class", "value")
      .attr("x", isNarrow ? 0 : totalWidth + 8)
      .attr("y", isNarrow ? top - 5 : top + barHeight / 2)
      .attr("dy", isNarrow ? null : "0.35em")
      .attr("font-size", 11)
      .text(`${format(d.on_view)} of ${format(d.objects)} on view (${share(d)})`);

    // Invisible hover target across the whole row
    bars.append("rect")
      .attr("x", -margin.left)
      .attr("y", top - (y.step() - barHeight) / 2)
      .attr("width", width)
      .attr("height", y.step())
      .attr("fill", INK)
      .attr("fill-opacity", 0)
      .on("mouseenter", event => d3.select(event.currentTarget)
        .attr("fill-opacity", 0.05))
      .on("mousemove", event => showTooltip(event,
        `<b>${d[kind]}</b><br>` +
        (kind === "donor" ? `Most of the gift is in ${d.department}<br>` : "") +
        `${format(d.objects)} objects, ${format(d.on_view)} on view (<b>${share(d)}</b>)`))
      .on("mouseleave", event => {
        d3.select(event.currentTarget).attr("fill-opacity", 0);
        hideTooltip();
      });
  }

  // Legend
  const legend_swatch = 10;

  const legend = g.append("g")
    .attr("class", "legend")
    .attr("transform", `translate(0, ${-margin.top + 8})`);

  const legendItem = legend.selectAll("g.legend-item")
    .data([
      {label: "On view", style: {fill: ON_VIEW_COLOR}},
      {label: "In storage", style: {hatch: true}},
    ])
    .join("g")
      .attr("class", "legend-item")
      .attr("transform", (d, i) => `translate(${i * 100}, 0)`);

  legendItem.each(function (d) {
    roughRect(d3.select(this), 0, 0, legend_swatch * 1.6, legend_swatch, d.style);
  });

  legendItem.append("text")
    .attr("x", legend_swatch * 1.6 + 6)
    .attr("y", legend_swatch / 2)
    .attr("dy", "0.35em")
    .attr("font-size", 10)
    .text(d => d.label);
  // Redraw optional donor leader lines (only on the donors view)
  if (typeof drawLeaders === "function") drawLeaders(kind, x, y);
}

// Optional right-angle leader lines from donor bars down to example photos (used on the story page)
const donorFinds = container.node().querySelector(".find-row[data-donor-finds]");
let drawLeaders = null;
let lastState = null;
const LEADER_COLOR = "#9a9082";

if (donorFinds) {
  container.node().append(donorFinds);
  const layer = container.append("svg").attr("class", "donor-leaders");
  traceDown(layer);
  drawLeaders = (kind, x, y) => {
    if (kind !== undefined) lastState = {kind, x, y};
    if (!lastState) return;
    layer.selectAll("*").remove();
    if (lastState.kind !== "donor") {
      layer.style("display", "none");
      return;
    }
    layer.style("display", null);
    const lb = layer.node().getBoundingClientRect();
    const sb = svg.node().getBoundingClientRect();
    if (!lb.width || !sb.width) return;
    const unit = sb.width / width;
    layer.attr("viewBox", `0 0 ${lb.width} ${lb.height}`);

    const labelNodes = g.selectAll("text").nodes();
    const leftLabels = labelNodes.filter(el => el.getAttribute("text-anchor") === "end");
    const minLeftLabel = leftLabels.length
      ? Math.min(...leftLabels.map(el => el.getBoundingClientRect().left - lb.left))
      : sb.left - lb.left + 40;

    for (const fig of donorFinds.querySelectorAll("figure[data-donor]")) {
      const donorName = fig.dataset.donor;
      const d = donors.find(r => r.donor === donorName);
      if (!d) continue;
      const img = fig.querySelector("img");
      if (!img) continue;
      const fb = img.getBoundingClientRect();
      const fx = fb.left - lb.left + fb.width / 2;
      const fy = fb.top - lb.top - 6;
      const rowMidY = sb.top - lb.top + (margin.top + lastState.y(d.donor) + lastState.y.bandwidth() / 2) * unit;
      const rowBotY = sb.top - lb.top + (margin.top + lastState.y(d.donor) + lastState.y.bandwidth()) * unit + 4;
      const route = fig.dataset.route ?? "drop";

      let pathD, dotX, dotY;
      if (route === "left") {
        // Go left from the donor label past all other donor labels into the clean left margin, then straight down
        const labelEl = leftLabels.find(el => el.textContent.startsWith(donorName));
        const labelLeft = labelEl ? labelEl.getBoundingClientRect().left - lb.left : minLeftLabel;
        const gutterX = Math.max(8, minLeftLabel - 14);
        dotX = labelLeft - 8;
        dotY = rowMidY;
        const targetX = gutterX >= fb.left - lb.left && gutterX <= fb.right - lb.left ? gutterX : fb.left - lb.left + 18;
        pathD = targetX === gutterX
          ? `M${dotX},${dotY} H${gutterX} V${fy}`
          : `M${dotX},${dotY} H${gutterX} V${fy - 14} H${targetX} V${fy}`;
      } else {
        // Drop straight down in open white space from just under the value label to the image
        const barRight = sb.left - lb.left + (margin.left + lastState.x(d.objects)) * unit;
        const startX = Math.max(fx, barRight + 14);
        dotX = startX;
        dotY = rowBotY;
        pathD = Math.abs(startX - fx) < 2
          ? `M${dotX},${dotY} V${fy}`
          : `M${dotX},${dotY} V${fy - 14} H${fx} V${fy}`;
      }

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
  window.addEventListener("resize", () => drawLeaders());
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => drawLeaders()).observe(container.node());
  }
  for (const img of donorFinds.querySelectorAll("img")) {
    if (!img.complete) img.addEventListener("load", () => drawLeaders());
  }
}

draw(donors, "donor");
setActive(donorsBtn);

// Card strip: example trading cards from the Burdick collection (omitted when story donor photos are embedded)
// Data: q9_burdick_cards.json (made by src/burdick_cards.py, which asks the Met API for image links).
// The images load from the Met's own site. If the file is missing, the strip is left out.
const CARDS_PATH = "/data/q9_burdick_cards.json";

const cards = donorFinds ? [] : await d3.json(CARDS_PATH).catch(() => []);

if (cards.length > 0) {
  const strip = container.append("section")
    .attr("class", "card-strip");

  strip.append("h3")
    .text("From the Burdick collection, almost all in storage");

  strip.append("p")
    .attr("class", "card-note")
    .text(`A few of Jefferson R. Burdick's ${format(39213)} cards. Click a card to see it on the Met's website.`);

  const card = strip.append("div")
    .attr("class", "card-grid")
    .selectAll("a")
    .data(cards)
    .join("a")
      .attr("class", "card")
      .attr("href", d => d.url)
      .attr("target", "_blank")
      .attr("rel", "noopener");

  card.append("img")
    .attr("src", d => d.img)
    .attr("alt", d => d.title)
    .attr("loading", "lazy");

  // Titles are long ("Elsie Pettie, from the Actresses series (N245) issued by ..."):
  // show the part before ", from" and put the full title in the hover text
  card.append("span")
    .attr("class", "card-title")
    .attr("title", d => d.title)
    .text(d => d.title.split(", from ")[0]);

  card.append("span")
    .attr("class", "card-meta")
    .text(d => [d.maker, d.date].filter(Boolean).join(", "));
}

// Bars run out from the axis as you scroll, largest donor first; each count lands with its bar
onScrub(svg.node(), t => {
  const run = i => easeInOut(phase(t, i * 0.04, i * 0.04 + 0.4));
  g.selectAll("g.bar").attr("transform", (d, i) => run(i) < 1 ? `scale(${run(i)},1)` : null);
  g.selectAll("text.value").attr("opacity", (d, i) => isNarrow || run(i) === 1 ? null : 0);
});
