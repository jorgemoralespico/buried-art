import {ramp, textOn, roughRect} from "./paint.js";
import {isNarrow} from "./scroll.js";

const DATA_PATH = "../data/q7.csv";
const CHART_ID = "q7-chart";
const TITLE = "Display rate by size and material";
const QUESTION = "How do object size and material relate to the likelihood that an object is on display?";

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(container.attr("data-title") ?? TITLE);
container.append("p")
  .attr("class", "question")
  .text(container.attr("data-question") ?? QUESTION);
container.append("p")
  .text("A non-empty gallery number is used as a proxy for being on display.");

container.append("h3").text("All departments");
container.append("div").attr("id", "q7-all");

// Second heatmap - buttons switch it between everything except Egyptian Art and Egyptian Art alone
const compareTitle = container.append("h3").text("Without Egyptian Art");

const controls = container.append("div")
  .style("display", "flex")
  .style("justify-content", "center")
  .style("gap", "10px");

const withoutBtn = controls.append("button").text("Without Egyptian Art");
const onlyBtn = controls.append("button").text("Only Egyptian Art");

function setActive(btn) {
  controls.selectAll("button")
    .style("font-weight", 400)
    .style("background", null);
  btn.style("font-weight", 700)
    .style("background", "var(--pressed)");
}

container.append("div").attr("id", "q7-compare");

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

const sizes = ["<5 cm", "5-10", "10-25", "25-50", "50-100", "100+ cm", "No size"];

// Draw a simple heatmap so size and material can be considered together.
function drawHeatmap(selector, rows, maxPercent) {
  const materials = [...new Set(rows.map((row) => row.material))];
  const width = isNarrow ? 340 : 950;
  const height = isNarrow ? 420 : 560;
  const margin = isNarrow ? { top: 6, right: 2, bottom: 30, left: 90 } : { top: 25, right: 25, bottom: 70, left: 145 };

  const x = d3.scaleBand().domain(sizes).range([margin.left, width - margin.right]).padding(0.04);
  const y = d3.scaleBand().domain(materials).range([margin.top, height - margin.bottom]).padding(0.04);
  const color = d3.scaleSequential(ramp).domain([0, maxPercent]);
  const empty = (d) => d.objects === 0;   // no objects of this size and material

  d3.select(selector).selectAll("*").remove();

  const svg = d3.select(selector)
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("width", width)
    .classed("fits", isNarrow);

  svg.append("g")
    .attr("transform", `translate(0, ${height - margin.bottom})`)
    .call(d3.axisBottom(x).tickSize(0).tickPadding(6))
    .call((a) => a.select(".domain").remove())
    .call((a) => { if (isNarrow) a.selectAll("text").attr("font-size", 8.5); });

  svg.append("g")
    .attr("transform", `translate(${margin.left}, 0)`)
    .call(d3.axisLeft(y).tickSize(0).tickPadding(6))
    .call((a) => a.select(".domain").remove());

  const cells = svg.selectAll("g.cell")
    .data(rows)
    .join("g")
    .attr("class", "cell");

   // hand-drawn cells
  cells.each(function (d) {
    roughRect(d3.select(this), 
    x(d.size), y(d.material),
    x.bandwidth(), y.bandwidth(),
    empty(d) ? {hatch: true} : {fill: color(d.percent)});
  });

  // Data labels inside each cell
  cells.append("text")
    .attr("x", (d) => x(d.size) + x.bandwidth() / 2)
    .attr("y", (d) => y(d.material) + y.bandwidth() / 2 + 4)
    .attr("text-anchor", "middle")
    .attr("font-size", isNarrow ? 9 : 10)
    .attr("fill", (d) => empty(d) ? "#5d554c" : textOn(color(d.percent)))
    .text((d) => empty(d) ? "none" : `${d.percent.toFixed(1)}%`);

  // Tooltip on hover (the whole cell group: shape and label)
  cells
    .on("mousemove", (event, d) => showTooltip(event,
      `<b>${d.material}</b> | ${d.size}<br>` +
      `${d.onView.toLocaleString()} of ${d.objects.toLocaleString()} objects on view ` +
      `(<b>${d.percent.toFixed(1)}%</b>)`))
    .on("mouseleave", hideTooltip);
}
d3.csv(DATA_PATH, (row) => ({
  size: row.size,
  material: row.material,
  scope: row.scope,
  onView: Number(row.onView),
  objects: Number(row.objects),
  percent: Number(row.percent),
}))
  .then((data) => {
    // Use one color scale for all 3 data sets so they can be compared
    const maxPercent = 100;
    drawHeatmap("#q7-all", data.filter((row) => row.scope === "All departments"), maxPercent);

    // Second heatmap, with a button for each comparison
    function showCompare(scope, btn) {
      compareTitle.text(scope);
      setActive(btn);
      hideTooltip();
      drawHeatmap("#q7-compare", data.filter((row) => row.scope === scope), maxPercent);
    }
    withoutBtn.on("click", () => showCompare("Without Egyptian Art", withoutBtn));
    onlyBtn.on("click", () => showCompare("Only Egyptian Art", onlyBtn));
    showCompare("Without Egyptian Art", withoutBtn);
  })
  .catch((error) => console.error("Could not load Q7 data.", error));
