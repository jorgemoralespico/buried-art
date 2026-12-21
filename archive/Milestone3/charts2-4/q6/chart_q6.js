const DATA_PATH = "../../../Milestone2/data/processed/q6_gender_by_period.csv";

const width = 1000;
const height = 450;
const margin = {top: 20, right: 170, bottom: 60, left: 60};
const w = width - margin.left - margin.right;
const h = height - margin.top - margin.bottom;

// Page text
const CHART_ID = "q6-chart";
const TITLE = "Q6: Gender representation over time";
const QUESTION = "How does the representation of artists vary by gender across the collection? Has the representation of artists of different genders changed across different periods?";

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
let data = await d3.csv(DATA_PATH, d3.autoType);
data = data.map(d => ({
    ...d,
    period: d.period.replace(/–/g, "-"),
    female: d.female_objects,                        // at least one woman credited
    non_female: d.with_artist - d.female_objects,    // artist listed, no woman credited
    no_gender: d.objects - d.with_artist,            // no artist listed
}));
console.table(data.slice(0, 10))

// Data Handling
const x_field = "period"

// hardcoded here because there is an order
// not including "Unknown"
const PERIOD_VALUES = ["Before 1000 BCE", "1000-1 BCE", "1-500", "500-1000", "1000-1300", "1300-1500", "1500-1700", "1700-1800", "1800-1900", "1900-present"]

const period_totals  = d3.rollups(data, 
    v => d3.sum(v, d => d.objects), d => d.period
  ).map(([period, objects]) => ({ period, objects }));


// stacked bottom -> top
const GENDER_VALUES = ["female", "non_female", "no_gender"];
const GENDER_LABELS = {female: "Female", non_female: "Non-female", no_gender: "No gender specified"};

// [
//   [[y0, y1], [y0, y1]...]  per gender group, each bar normalized to 100%
// ]
const series = d3.stack()
  .keys(GENDER_VALUES)
  .value(([, row], key) => row[key])
  .offset(d3.stackOffsetExpand)
  (d3.index(
    data.filter(d => PERIOD_VALUES.includes(d[x_field])),   // drop periods not on the x axis ("Unknown")
    d => d[x_field]));

// Scales
const x = d3.scaleBand()
  .domain(PERIOD_VALUES)
  .range([0, w])
  .padding(0.05)
const y = d3.scaleLinear()
  .domain([0, 1])
  .range([h, 0])

const color = d3.scaleOrdinal()
  .domain(GENDER_VALUES)
  .range(["#ff7520", "#9eacff", "#d7d7d7"])  // female, non-female, unknwon
  .unknown("#ccc")

// y axis
g.append("g")
  .attr("class", "axis y-axis")
  .call(d3.axisLeft(y).ticks(5).tickFormat(d3.format(".0%")))
  .call(g => g.select(".domain").remove())
  .call(g => g.selectAll(".tick line").clone()   // light gridlines across the chart
    .attr("x2", w)
    .attr("stroke-opacity", 0.15));

g.append("text")
  .attr("class", "axis-label")
  .attr("transform", "rotate(-90)")
  .attr("x", -h / 2)
  .attr("y", -40)
  .attr("text-anchor", "middle")
  .attr("font-size", 12)
  .text("Share of objects");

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
  .text("Period");

g.selectAll("g.layer")
  .data(series)
  // g per big bar
  .join("g")
    .attr("class", "layer")
    .attr("fill", s => color(s.key))
  .selectAll("rect.bar")
  // rect per little stacked bar
  .data(s => s.map(d => (d.key = s.key, d)))   // carry the gender group onto each segment
  .join("rect")
    .attr("class", "bar")
    .attr("x", d => x(d.data[0]))
    .attr("y", d => y(d[1]))
    .attr("height", d => y(d[0]) - y(d[1]))
    .attr("width", x.bandwidth())
    .on("mousemove", (event, d) => showTooltip(event,
      `<b>${GENDER_LABELS[d.key]}</b>: ${d.data[0]}<br>` +
      `${d3.format(".1%")(d[1] - d[0])} (${d3.format(",")(d.data[1][d.key])} objects)`))
    .on("mouseleave", hideTooltip);

// Legend
const legend_swatch = 10;
const legend_row = 18;

const legend = g.append("g")
  .attr("class", "legend")
  .attr("transform", `translate(${w + 16}, 0)`);

legend.append("text")
  .attr("y", 0)
  .attr("font-size", 11)
  .attr("font-weight", 600)
  .text("Artist gender");

const legendItem = legend.selectAll("g.legend-item")
  .data(GENDER_VALUES.slice().reverse())
  .join("g")
    .attr("class", "legend-item")
    .attr("transform", (d, i) => `translate(0, ${12 + i * legend_row})`);

legendItem.append("rect")
  .attr("width", legend_swatch)
  .attr("height", legend_swatch)
  .attr("rx", 2)
  .attr("fill", d => color(d));

legendItem.append("text")
  .attr("x", legend_swatch + 6)
  .attr("y", legend_swatch / 2)
  .attr("dy", "0.35em")
  .attr("font-size", 10)
  .text(d => GENDER_LABELS[d]);
