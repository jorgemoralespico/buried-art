const MEDIUM_DATA_PATH = "../../public/data/q8_medium.csv";
const THEME_DATA_PATH = "../../public/data/q8_theme.csv";
const CHART_ID = "q8-chart";
const TITLE = "Q8: Materials and selected themes over time";
const QUESTION = "How have selected themes and artistic mediums changed across historical periods?";

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(TITLE);
container.append("p")
  .attr("class", "question")
  .text(QUESTION);
container.append("p")
  .text("Periods are categorical because their lengths are not equal. Theme percentages use tagged objects.");

container.append("h3").text("Material composition by period");
container.append("div").attr("id", "q8-medium");
container.append("h3").text("Selected tagged themes by period");
container.append("div").attr("id", "q8-theme");
container.append("h3").text("Tag coverage by period");
container.append("div").attr("id", "q8-coverage");

const periods = ["BCE", "1-999", "1000-1499", "1500-1699", "1700-1799", "1800-1899", "1900+"];

// Use heatmap to treat the unequal historical periods as categories 
function drawHeatmap(selector, rows) {
  const groups = [...new Set(rows.map((row) => row.group))];
  const width = 950;
  const rowHeight = 38;
  const height = 90 + groups.length * rowHeight;
  const margin = { top: 20, right: 25, bottom: 65, left: 145 };

  const x = d3.scaleBand().domain(periods).range([margin.left, width - margin.right]).padding(0.04);
  const y = d3.scaleBand().domain(groups).range([margin.top, height - margin.bottom]).padding(0.04);
  const maxPercent = d3.max(rows, (row) => row.percent) ?? 0;
  const color = d3.scaleSequential(d3.interpolateOranges).domain([0, maxPercent]);

  const svg = d3.select(selector)
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("width", width);

  svg.append("g")
    .attr("transform", `translate(0, ${height - margin.bottom})`)
    .call(d3.axisBottom(x))
    .selectAll("text")
    .attr("transform", "rotate(-30)")
    .attr("text-anchor", "end");

  svg.append("g")
    .attr("transform", `translate(${margin.left}, 0)`)
    .call(d3.axisLeft(y));

  const cells = svg.selectAll("g.cell")
    .data(rows)
    .join("g")
    .attr("class", "cell");

  cells.append("rect")
    .attr("x", (d) => x(d.period))
    .attr("y", (d) => y(d.group))
    .attr("width", x.bandwidth())
    .attr("height", y.bandwidth())
    .attr("fill", (d) => color(d.percent));

  cells.append("text")
    .attr("x", (d) => x(d.period) + x.bandwidth() / 2)
    .attr("y", (d) => y(d.group) + y.bandwidth() / 2 + 4)
    .attr("text-anchor", "middle")
    .attr("font-size", 11)
    .attr("fill", (d) => d.percent > maxPercent * 0.55 ? "white" : "#111")
    .text((d) => `${d.percent.toFixed(1)}%`);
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

  const width = 900;
  const height = 390;
  const margin = { top: 25, right: 25, bottom: 75, left: 65 };
  const x = d3.scaleBand().domain(periods).range([margin.left, width - margin.right]).padding(0.25);
  const y = d3.scaleLinear().domain([0, 100]).range([height - margin.bottom, margin.top]);

  const svg = d3.select("#q8-coverage")
    .append("svg")
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("width", width);

  svg.append("g")
    .attr("transform", `translate(0, ${height - margin.bottom})`)
    .call(d3.axisBottom(x));

  svg.append("g")
    .attr("transform", `translate(${margin.left}, 0)`)
    .call(d3.axisLeft(y).tickFormat((value) => `${value}%`));

  svg.selectAll("rect")
    .data(coverage)
    .join("rect")
    .attr("x", (d) => x(d.period))
    .attr("y", (d) => y(d.percent))
    .attr("width", x.bandwidth())
    .attr("height", (d) => y(0) - y(d.percent))
    .attr("fill", "#e07b39");

  svg.selectAll("text.value")
    .data(coverage)
    .join("text")
    .attr("class", "value")
    .attr("x", (d) => x(d.period) + x.bandwidth() / 2)
    .attr("y", (d) => y(d.percent) - 6)
    .attr("text-anchor", "middle")
    .attr("font-size", 11)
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
