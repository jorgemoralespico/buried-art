// Q2: Composition vs World Population
// Data: q2_region_period_vs_population.csv
//

const DATA_PATH = "../../../Milestone2/data/processed/q5_artists.csv";

const width = 1000;
const height = 450;
const margin = {top: 20, right: 20, bottom: 60, left: 250};
const w = width - margin.left - margin.right;
const h = height - margin.top - margin.bottom;

// Page text
const CHART_ID = "q5-chart";
const TITLE = "Q5: Composition by artist";
const QUESTION = "Of the work that is displayed, are there certain artists that dominate the collection?";

const container = d3.select(`#${CHART_ID}`);
container.append("h2")
  .attr("class", "chart-title")
  .text(TITLE);
container.append("p")
  .attr("class", "question")
  .text(QUESTION);

// SVG
const svg = container
  .append("svg")
  .attr("viewBox", `0 0 ${width} ${height}`);

const g = svg.append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

// Tooltip
const tooltip = container
  .append("div")
  .attr("class", "tooltip");

function showTooltip(event, html) {
  const box = container.node().getBoundingClientRect();
  tooltip
    .html(html)
    .style("opacity", 1)
    .style("left", `${event.clientX - box.left + 12}px`)
    .style("top", `${event.clientY - box.top + 12}px`);
}

function hideTooltip() {
  tooltip.style("opacity", 0);
}

// Load Data
const TOP_N = 10;

let data = await d3.csv(DATA_PATH, d3.autoType);
data.sort((a, b) => d3.descending(a.count, b.count));
data = data.filter(d => d.artist !== "Unknown");  // filter out unknown
data = data.slice(0, TOP_N)  // only top n artists
console.table(data);

// Data Handling
const x_field = "count"
const y_field = "artist"

const x_label = "Object Count"
const y_label = "Artist"

console.log([0, d3.max(data, d => d[x_field])])

// Scales
const x = d3.scaleLinear()
  .domain([0, d3.max(data, d => d[x_field])])
  .range([0, w])
  .nice()

const y = d3.scaleBand()
  .domain(data.map(d => d[y_field]))
  .range([0, h])
  .padding(0.05)

// y axis
g.append("g")
  .attr("class", "axis y-axis")
  .call(d3.axisLeft(y).ticks(6))

g.append("text")
  .attr("class", "axis-label")
  .attr("transform", "rotate(-90)")
  .attr("x", -h / 2)
  .attr("y", -margin.left + 30)
  .attr("text-anchor", "middle")
  .attr("font-size", 12)
  .text(y_label);

// x axis
g.append("g")
  .attr("class", "axis x-axis")
  .attr("transform", `translate(0,${h})`)
  .call(d3.axisBottom(x))

g.append("text")
  .attr("class", "axis-label")
  .attr("x", w / 2)
  .attr("y", h + 40)
  .attr("text-anchor", "middle")
  .attr("font-size", 12)
  .text(x_label);

// bars
g.selectAll("rect.bar")
  .data(data)
  .join("rect")
    .attr("class", "bar")
    .attr("x", 0)
    .attr("y", d => y(d[y_field]))
    .attr("width", d => x(d[x_field]))
    .attr("height", y.bandwidth())
    .attr("fill", (d, i) => i%2 === 0 ? "#eb9d59" : "#fdbd86")  // alternating colors