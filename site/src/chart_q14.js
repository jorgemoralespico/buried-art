// Q14: The largest donors to the Met
// Data: q12_top_donors.csv, q12_donor_stats.json (scripts/prepare-q12.js)

import {PIGMENTS, INK, INK_2, GRAPHITE, roughRect, roughLine} from "./paint.js";
import {isNarrow} from "./scroll.js";

// Data
const DONORS_PATH = "../data/q12_top_donors.csv";
const DONOR_STATS_PATH = "../data/q12_donor_stats.json";

// Chart size
const width = isNarrow ? 340 : 900;
const ROW = isNarrow ? 46 : 32;   // two-line labels: donor name and department

// Page text
const CHART_ID = "q14-chart";
const TITLE = "The largest donors";
const QUESTION = "How big is Burdick's gift next to the Met's other donors?";

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(container.attr("data-title") ?? TITLE);

container.append("p")
  .attr("class", "question")
  .text(container.attr("data-question") ?? QUESTION);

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
const pct1 = d3.format(".1%");

// Load Data
const [donors, donorStats] = await Promise.all([
  d3.csv(DONORS_PATH, d3.autoType),
  d3.json(DONOR_STATS_PATH),
]);

// The largest donors, as a share of the whole collection.
// On view is painted, in storage is hatched (same encoding as Q9 and Q10).
const BURDICK = "Jefferson R. Burdick";
const ON_VIEW_COLOR = PIGMENTS.ultramarine;
const burdick = donors.find(d => d.donor === BURDICK);


// phones: name and department sit above the bar
const donorMargin = isNarrow ? {top: 40, right: 46, bottom: 40, left: 10} : {top: 40, right: 110, bottom: 40, left: 240};
const plotWidth = width - donorMargin.left - donorMargin.right;
const donorHeight = donorMargin.top + donorMargin.bottom + donors.length * ROW;

const donorSvg = container
  .append("svg")
  .attr("viewBox", `0 0 ${width} ${donorHeight}`)
  .classed("fits", isNarrow);

const dg = donorSvg.append("g")
  .attr("transform", `translate(${donorMargin.left},${donorMargin.top})`);

const dx = d3.scaleLinear()
  .domain([0, 1.05 * d3.max(donors, d => d.share)])
  .range([0, plotWidth])
  .nice();

const dy = d3.scaleBand()
  .domain(donors.map(d => d.donor))
  .range([0, donors.length * ROW])
  .paddingInner(isNarrow ? 0.7 : 0.25)
  .paddingOuter(isNarrow ? 0.55 : 0.25);

// Gridlines and x axis
for (const tick of dx.ticks(isNarrow ? 4 : 5)) {
  roughLine(dg, dx(tick), 0, dx(tick), donors.length * ROW, {color: "#c4bdb3", width: 0.6});
}
dg.append("g")
  .attr("class", "axis")
  .attr("transform", `translate(0,${donors.length * ROW})`)
  .call(d3.axisBottom(dx).ticks(isNarrow ? 4 : 5).tickSize(0).tickPadding(8).tickFormat(d3.format(".0%")))
  .call(a => a.select(".domain").remove())
  .call(a => a.selectAll("text").attr("fill", INK_2));

dg.append("text")
  .attr("x", plotWidth / 2)
  .attr("y", donors.length * ROW + 34)
  .attr("text-anchor", "middle")
  .attr("font-size", 11)
  .attr("fill", INK_2)
  .text(`Share of all ${fmt(donorStats.totalObjects)} objects at the Met`);

// Column header for the on-view counts
dg.append("text")
  .attr("x", isNarrow ? plotWidth + donorMargin.right : plotWidth + 12)
  .attr("text-anchor", isNarrow ? "end" : null)
  .attr("y", -4)
  .attr("font-size", 11)
  .attr("font-weight", 600)
  .attr("fill", INK_2)
  .text("On view");

// Legend
const legendSwatch = 10;
const legendItem = dg.append("g")
  .attr("transform", `translate(0,${-donorMargin.top + 8})`)
  .selectAll("g")
  .data([
    {label: "On view", style: {fill: ON_VIEW_COLOR}},
    {label: "In storage", style: {hatch: true}},
  ])
  .join("g")
    .attr("transform", (d, i) => `translate(${i * 100},0)`);

legendItem.each(function (d) {
  roughRect(d3.select(this), 0, 0, legendSwatch * 1.6, legendSwatch, d.style);
});

legendItem.append("text")
  .attr("x", legendSwatch * 1.6 + 6)
  .attr("y", legendSwatch / 2)
  .attr("dy", "0.35em")
  .attr("font-size", 10)
  .text(d => d.label);

const donorRows = dg.selectAll("g.donor")
  .data(donors)
  .join("g")
    .attr("class", "donor")
    .attr("transform", d => `translate(0,${dy(d.donor)})`);

// Bars: the on-view part painted, the rest hatched
donorRows.each(function (d) {
  const row = d3.select(this);
  const totalWidth = dx(d.share);
  const onViewWidth = totalWidth * d.onView / d.objects;
  if (totalWidth - onViewWidth >= 1) {
    roughRect(row, onViewWidth, 0, totalWidth - onViewWidth, dy.bandwidth(), {hatch: true});
  }
  if (onViewWidth >= 1) {
    roughRect(row, 0, 0, onViewWidth, dy.bandwidth(), {fill: ON_VIEW_COLOR});
  }
});

// Row labels: the donor's name, and the department holding most of their gift
const donorLabels = donorRows.append("text")
  .attr("x", isNarrow ? 0 : -8)
  .attr("y", isNarrow ? -17 : dy.bandwidth() / 2)
  .attr("text-anchor", isNarrow ? "start" : "end")
  .attr("font-size", 11)
  .attr("fill", INK);

donorLabels.append("tspan")
  .attr("dy", isNarrow ? 0 : "-0.15em")
  .attr("font-weight", d => d.donor === BURDICK ? 700 : 600)
  .text(d => d.donor);

donorLabels.append("tspan")
  .attr("x", isNarrow ? 0 : -8)
  .attr("dy", isNarrow ? 12 : "1.1em")
  .attr("font-size", 9)
  .attr("fill", INK_2)
  .text(d => d.department);

// Share at the end of each bar
donorRows.append("text")
  .attr("x", d => dx(d.share) + 5)
  .attr("y", dy.bandwidth() / 2)
  .attr("dy", "0.35em")
  .attr("font-size", 10.5)
  .attr("font-weight", d => d.donor === BURDICK ? 700 : 400)
  .attr("fill", INK_2)
  .text(d => pct1(d.share));

donorRows.append("text")
  .attr("x", plotWidth + 12)
  .attr("y", dy.bandwidth() / 2)
  .attr("dy", "0.35em")
  .attr("font-size", 11)
  .attr("fill", d => d.onView <= 1 ? GRAPHITE : INK)
  .text(d => fmt(d.onView));

// invisible hit area across the whole row
donorRows.append("rect")
  .attr("x", -donorMargin.left)
  .attr("width", width)
  .attr("height", dy.bandwidth())
  .attr("fill", "transparent")
  .on("mousemove", (event, d) => showTooltip(event,
    `<b>${d.donor}</b><br>` +
    `Most of the gift is in ${d.department}<br>` +
    `${fmt(d.objects)} objects (${pct1(d.share)} of the collection)<br>` +
    `${fmt(d.onView)} on view (${pct1(d.onView / d.objects)})`))
  .on("mouseleave", hideTooltip);

container.append("p")
  .attr("class", "question")
  .text(`Burdick's ${fmt(burdick.objects)} objects are ${pct1(burdick.share)} of everything the Met owns. ` +
        `Of the ${fmt(donorStats.donors)} named donors, ${fmt(donorStats.singleObjectDonors)} gave a single object, ` +
        `and the median donor gave ${fmt(donorStats.medianObjects)}.`);
