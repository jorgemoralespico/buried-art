import {textOn, PIGMENTS, roughRect, roughAxis} from "./paint.js";
import {isNarrow} from "./scroll.js";

const MEDIUM_DATA_PATH = "../data/q8_medium.csv";
const THEME_DATA_PATH = "../data/q8_theme.csv";
const CHART_ID = "q8-chart";
const TITLE = "Materials and selected themes over time";
const QUESTION = "How have selected themes and artistic mediums changed across historical periods?";
const orangeRamp = d3.piecewise(d3.interpolateLab, ["#f9e2bf", "#f6c682", "#f09a42", "#da6a20", "#9a3d0e"]);

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(container.attr("data-title") ?? TITLE);
container.append("p")
  .attr("class", "question")
  .text(container.attr("data-question") ?? QUESTION);
container.append("p")
  .text("Periods are categorical because their lengths are not equal. Theme percentages use tagged objects.");

container.append("h3").text("Material composition by period");
container.append("div").attr("id", "q8-medium");
container.append("h3").text("Selected tagged themes by period");
container.append("div").attr("id", "q8-theme");
container.append("h3").text("Tag coverage by period");
container.append("div").attr("id", "q8-coverage");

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

const periods = ["BCE", "1-999", "1000-1499", "1500-1699", "1700-1799", "1800-1899", "1900+"];

// Use heatmap to treat the unequal historical periods as categories 
function drawHeatmap(selector, rows) {
  const groups = [...new Set(rows.map((row) => row.group))];
  const width = isNarrow ? 340 : 950;
  const rowHeight = 38;
  const height = 90 + groups.length * rowHeight;
  const margin = isNarrow ? { top: 6, right: 2, bottom: 65, left: 90 } : { top: 20, right: 25, bottom: 65, left: 145 };

  const x = d3.scaleBand().domain(periods).range([margin.left, width - margin.right]).padding(0.04);
  const y = d3.scaleBand().domain(groups).range([margin.top, height - margin.bottom]).padding(0.04);
  const maxPercent = d3.max(rows, (row) => row.percent) ?? 0;
  const color = d3.scaleSequential(orangeRamp).domain([0, maxPercent]);

  const svg = d3.select(selector)
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("width", width)
    .classed("fits", isNarrow);

  svg.append("g")
    .attr("transform", `translate(0, ${height - margin.bottom})`)
    .call(d3.axisBottom(x)
      .tickSize(0)
      .tickPadding(6))
    .call((a) => a.select(".domain").remove())
    .selectAll("text")
      .attr("transform", "rotate(-30)")
      .attr("text-anchor", "end");

  svg.append("g")
    .attr("transform", `translate(${margin.left}, 0)`)
    .call(d3.axisLeft(y).tickSize(0).tickPadding(6))
    .call((a) => a.select(".domain").remove());

  const cells = svg.selectAll("g.cell")
    .data(rows)
    .join("g")
    .attr("class", "cell");

  cells.each(function (d) {
    roughRect(d3.select(this),
    x(d.period), y(d.group),
    x.bandwidth(), y.bandwidth(),
    {fill: color(d.percent)});
  });

  cells.append("text")
    .attr("x", (d) => x(d.period) + x.bandwidth() / 2)
    .attr("y", (d) => y(d.group) + y.bandwidth() / 2 + 4)
    .attr("text-anchor", "middle")
    .attr("font-size", isNarrow ? 9 : 11)
    .attr("fill", (d) => textOn(color(d.percent)))
    .text((d) => `${d.percent.toFixed(1)}%`);

  cells
    .on("mousemove", (event, d) => showTooltip(event,
      `<b>${d.group}</b> | ${d.period}<br>` +
      `<b>${d.percent.toFixed(1)}%</b> of the period's objects`))
    .on("mouseleave", hideTooltip);
}

function drawCoverageChart(rows) {
  // The denominators repeat for every theme which is why we only use one row
  const coverage = periods.map((period) => {
    const row = rows.find((item) => item.period === period);
    return {
      period,
      percent: row.periodTotal === 0 ? 0 : (row.taggedObjects / row.periodTotal) * 100,
    };
  });

  const width = isNarrow ? 340 : 900;
  const height = isNarrow ? 300 : 390;
  const margin = isNarrow ? { top: 25, right: 4, bottom: 60, left: 42 } : { top: 25, right: 25, bottom: 75, left: 65 };
  const x = d3.scaleBand().domain(periods).range([margin.left, width - margin.right]).padding(0.25);
  const y = d3.scaleLinear().domain([0, 100]).range([height - margin.bottom, margin.top]);

  const svg = d3.select("#q8-coverage")
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("width", width)
    .classed("fits", isNarrow);

  roughAxis(
    svg.append("g")
      .attr("class", "axis")
      .attr("transform", `translate(0, ${height - margin.bottom})`),
    x, "bottom"
  );

  roughAxis(
    svg.append("g")
      .attr("class", "axis")
      .attr("transform", `translate(${margin.left}, 0)`),
    y, "left",
    {ticks: 5, format: (value) => `${value}%`, gridLength: width - margin.left - margin.right}
  );

  if (isNarrow) svg.select(".axis").selectAll("text")
    .attr("transform", "rotate(-30)")
    .attr("text-anchor", "end");

  for (const d of coverage) {
    const barHeight = y(0) - y(d.percent);
    if (barHeight < 1) continue;
    roughRect(svg, 
      x(d.period), y(d.percent),
      x.bandwidth(), barHeight,
      {fill: "#da6a20"});
  }

  svg.selectAll("text.value")
    .data(coverage)
    .join("text")
    .attr("class", "value")
    .attr("x", (d) => x(d.period) + x.bandwidth() / 2)
    .attr("y", (d) => y(d.percent) - 6)
    .attr("text-anchor", "middle")
    .attr("font-size", isNarrow ? 9.5 : 11)
    .text((d) => `${d.percent.toFixed(1)}%`);
}

Promise.all([
  d3.csv(MEDIUM_DATA_PATH),
  d3.csv(THEME_DATA_PATH),
])
  .then(([mediumData, themeData]) => {
    const mediumRows = mediumData.map((row) => ({
      period: row.period,
      group: row.material,
      percent: Number(row.percent),
      periodTotal: Number(row.periodTotal),
      taggedObjects: 0,
    }));

    const periodTotals = new Map();
    for (const row of mediumRows) periodTotals.set(row.period, row.periodTotal);

    const themeRows = themeData.map((row) => ({
      period: row.period,
      group: row.theme,
      percent: Number(row.percent),
      periodTotal: periodTotals.get(row.period) ?? 0,
      taggedObjects: Number(row.taggedObjects),
    }));

    drawHeatmap("#q8-medium", mediumRows);
    drawHeatmap("#q8-theme", themeRows);
    drawCoverageChart(themeRows);
  })
  .catch((error) => console.error("Could not load Q8 data.", error));
