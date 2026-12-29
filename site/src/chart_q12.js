// Q12: The Jefferson R. Burdick collection
// Data: q12_top_artists.csv, q12_donor_stats.json (scripts/prepare-q12.js).
// The dot grid of every Burdick object is Q13 (chart_q13.js); the largest donors are Q14 (chart_q14.js).

import {PIGMENTS, INK, INK_2, GRAPHITE, roughRect, roughLine} from "./paint.js";
import {isNarrow, onScrub, phase, easeInOut} from "./scroll.js";

// Data
const ARTISTS_PATH = "/data/q12_top_artists.csv";
const DONOR_STATS_PATH = "/data/q12_donor_stats.json";

// Chart size
const width = isNarrow ? 340 : 900;

// Page text
const CHART_ID = "q12-chart";
const TITLE = "The Burdick collection";
const QUESTION = "Where did the artists with huge collections but almost nothing on view come from?";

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
const pct = d3.format(".0%");

// Load Data
const [artists, donorStats] = await Promise.all([
  d3.csv(ARTISTS_PATH, d3.autoType),
  d3.json(DONOR_STATS_PATH),
]);

// Burdick has one color in both panels
const BURDICK_COLOR = PIGMENTS.vermilion;

// Where the objects came from, in stacking order (columns of q12_top_artists.csv, scripts/prepare-q12.js).
// Single donors behind large blocks get their own color; every other gift or bequest is one group,
// so one man (Burdick) is not shown on the same footing as hundreds of donors.
const ACQUISITIONS = [
  {key: "burdick", label: "Jefferson R. Burdick", color: BURDICK_COLOR},
  {key: "evansArchive", label: "Walker Evans Archive (1994)", color: PIGMENTS.indigo,
   note: "acquired from the Estate of Walker Evans"},
  {key: "brewster", label: "William Brewster", color: PIGMENTS.madder},
  {key: "bechtel", label: "Edwin De T. Bechtel", color: PIGMENTS.verdigris,
   note: "includes gifts from Mrs. Edwin De T. Bechtel"},
  {key: "marsh", label: "Felicia Meyer Marsh", color: PIGMENTS.umber},
  {key: "otherDonors", label: `Gifts & bequests from ${fmt(donorStats.topArtistsOtherDonors)} other donors`, color: PIGMENTS.cerulean},
  {key: "purchase", label: "Purchases (museum funds)", color: PIGMENTS.ochre},
  {key: "other", label: "Not stated", color: "#c4bdb3"},
];

const barRow = isNarrow ? 34 : 24;          // phones: the name sits above its bar
// top leaves two rows for the legend above the "On view" header
const barMargin = isNarrow ? {top: 150, right: 44, bottom: 40, left: 4} : {top: 68, right: 110, bottom: 40, left: 220};
const barHeight = barMargin.top + barMargin.bottom + artists.length * barRow;
const bw = width - barMargin.left - barMargin.right;

const barSvg = container
  .append("svg")
  .attr("viewBox", `0 0 ${width} ${barHeight}`)
  .classed("fits", isNarrow);

const bg = barSvg.append("g")
  .attr("transform", `translate(${barMargin.left},${barMargin.top})`);

const x = d3.scaleLinear()
  .domain([0, d3.max(artists, d => d.objects)])
  .range([0, bw])
  .nice();

const y = d3.scaleBand()
  .domain(artists.map(d => d.artist))
  .range([0, artists.length * barRow])
  .paddingInner(isNarrow ? 0.62 : 0.25)
  .paddingOuter(isNarrow ? 0.5 : 0.25);

// Gridlines and x axis
for (const tick of x.ticks(isNarrow ? 3 : 5)) {
  roughLine(bg, x(tick), 0, x(tick), artists.length * barRow, {color: "#c4bdb3", width: 0.6});
}
bg.append("g")
  .attr("class", "axis")
  .attr("transform", `translate(0,${artists.length * barRow})`)
  .call(d3.axisBottom(x).ticks(isNarrow ? 3 : 5).tickSize(0).tickPadding(8).tickFormat(fmt))
  .call(a => a.select(".domain").remove())
  .call(a => a.selectAll("text").attr("fill", INK_2));

bg.append("text")
  .attr("x", bw / 2)
  .attr("y", artists.length * barRow + 34)
  .attr("text-anchor", "middle")
  .attr("font-size", 11)
  .attr("fill", INK_2)
  .text("Objects in the collection");

// Column header for the on-view counts
bg.append("text")
  .attr("x", isNarrow ? bw + barMargin.right : bw + 12)
  .attr("text-anchor", isNarrow ? "end" : null)
  .attr("y", -12)
  .attr("font-size", 11)
  .attr("font-weight", 600)
  .attr("fill", INK_2)
  .text("On view");

const rows = bg.selectAll("g.artist")
  .data(artists)
  .join("g")
    .attr("class", "artist")
    .attr("transform", d => `translate(0,${y(d.artist)})`);

// One segment per acquisition type, left to right in ACQUISITIONS order
rows.each(function (d) {
  const group = d3.select(this);
  const bar = group.append("g").attr("class", "bar");
  let start = 0;
  for (const a of ACQUISITIONS) {
    if (d[a.key] > 0) roughRect(bar, x(start), 0, x(start + d[a.key]) - x(start), y.bandwidth(), {fill: a.color});
    start += d[a.key];
  }
});

// Bars run out from the axis as you scroll, largest maker first
onScrub(barSvg.node(), t => {
  bg.selectAll("g.bar").attr("transform", (d, i) => {
    const run = easeInOut(phase(t, i * 0.03, i * 0.03 + 0.4));
    return run < 1 ? `scale(${run},1)` : null;
  });
});

rows.append("text")
  .attr("x", isNarrow ? 0 : -8)
  .attr("y", isNarrow ? -5 : y.bandwidth() / 2)
  .attr("dy", isNarrow ? null : "0.35em")
  .attr("text-anchor", isNarrow ? "start" : "end")
  .attr("font-size", 11)
  .attr("fill", INK)
  .text(d => d.artist);

rows.append("text")
  .attr("x", bw + 12)
  .attr("y", y.bandwidth() / 2)
  .attr("dy", "0.35em")
  .attr("font-size", 11)
  .attr("font-weight", d => d.onView === 0 ? 400 : 600)
  .attr("fill", d => d.onView === 0 ? GRAPHITE : INK)
  .text(d => fmt(d.onView));

// invisible hit area across the whole row
rows.append("rect")
  .attr("x", -barMargin.left)
  .attr("width", barMargin.left + bw + barMargin.right)
  .attr("height", y.bandwidth())
  .attr("fill", "transparent")
  .on("mousemove", (event, d) => showTooltip(event,
    `<b>${d.artist}</b><br>` +
    `${fmt(d.objects)} objects, ${fmt(d.onView)} on view<br>` +
    ACQUISITIONS.filter(a => d[a.key] > 0)
      .map(a => `<span style="color:${a.color}">&#9632;</span> ${a.label}: ${fmt(d[a.key])} (${pct(d[a.key] / d.objects)})` +
        (a.note ? ` <i>(${a.note})</i>` : ""))
      .join("<br>")))
  .on("mouseleave", hideTooltip);

// Legend: items flow left to right across the full width and wrap onto a second row
const barLegend = barSvg.append("g")
  .attr("transform", "translate(0,8)");
const LEGEND_ROW = 20;
let legendX = 0, legendY = 0;
for (const a of ACQUISITIONS) {
  const item = barLegend.append("g");
  roughRect(item, 0, 0, 12, 10, {fill: a.color});
  const text = item.append("text").attr("x", 17).attr("y", 5).attr("dy", "0.35em")
    .attr("font-size", 11).attr("font-weight", a.key === "burdick" ? 700 : 400).text(a.label);
  const itemWidth = 17 + text.node().getComputedTextLength();
  if (legendX > 0 && legendX + itemWidth > width) { legendX = 0; legendY += LEGEND_ROW; }
  item.attr("transform", `translate(${legendX},${legendY})`);
  legendX += itemWidth + 18;
}
