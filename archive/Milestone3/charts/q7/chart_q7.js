const DATA_PATH = "../../public/data/q7.csv";
const CHART_ID = "q7-chart";
const TITLE = "Q7: Display rate by size and material";
const QUESTION = "How do object size and material relate to the likelihood that an object is on display?";

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(TITLE);
container.append("p")
  .attr("class", "question")
  .text(QUESTION);
container.append("p")
  .text("A non-empty gallery number is used as a proxy for being on display.");

container.append("h3").text("All departments");
container.append("div").attr("id", "q7-all");
container.append("h3").text("Without Egyptian Art");
container.append("div").attr("id", "q7-no-egypt");

const sizes = ["<5 cm", "5-10", "10-25", "25-50", "50-100", "100+ cm", "No size"];

// Draw a simple heatmap so size and material can be considered together.
function drawHeatmap(selector, rows, maxPercent) {
  const materials = [...new Set(rows.map((row) => row.material))];
  const width = 950;
  const height = 560;
  const margin = { top: 25, right: 25, bottom: 70, left: 145 };

  const x = d3.scaleBand().domain(sizes).range([margin.left, width - margin.right]).padding(0.04);
  const y = d3.scaleBand().domain(materials).range([margin.top, height - margin.bottom]).padding(0.04);
  const color = d3.scaleSequential(d3.interpolateBlues).domain([0, maxPercent]);

  const svg = d3.select(selector)
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("width", width);

  svg.append("g")
    .attr("transform", `translate(0, ${height - margin.bottom})`)
    .call(d3.axisBottom(x));

  svg.append("g")
    .attr("transform", `translate(${margin.left}, 0)`)
    .call(d3.axisLeft(y));

  const cells = svg.selectAll("g.cell")
    .data(rows)
    .join("g")
    .attr("class", "cell");

  cells.append("rect")
    .attr("x", (d) => x(d.size))
    .attr("y", (d) => y(d.material))
    .attr("width", x.bandwidth())
    .attr("height", y.bandwidth())
    .attr("fill", (d) => color(d.percent));

  // Data labels inside each cell
  cells.append("text")
    .attr("x", (d) => x(d.size) + x.bandwidth() / 2)
    .attr("y", (d) => y(d.material) + y.bandwidth() / 2 + 4)
    .attr("text-anchor", "middle")
    .attr("font-size", 10)
    .attr("fill", (d) => d.percent > maxPercent * 0.55 ? "white" : "#111")
    .text((d) => `${d.percent.toFixed(1)}%`);

  cells.append("title")
    .text((d) => `${d.material}, ${d.size}: ${d.onView.toLocaleString()} of ${d.objects.toLocaleString()} objects on view (${d.percent.toFixed(1)}%)`);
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
    // Use one color scale for 2 data sets
    const maxPercent = d3.max(data, (row) => row.percent) ?? 0;
    drawHeatmap("#q7-all", data.filter((row) => row.scope === "All departments"), maxPercent);
    drawHeatmap("#q7-no-egypt", data.filter((row) => row.scope === "Without Egyptian Art"), maxPercent);
  })
  .catch((error) => console.error("Could not load Q7 data.", error));
