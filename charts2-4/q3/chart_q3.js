// Q3: In Collection vs On View
// Data: q3_on_view_region_period.csv
//

// Data
const DATA_PATH = "../../data/processed/q3_on_view_region_period.csv";

// Chart size
const width = 900;
const height = 450;
const margin = {top: 30, right: 20, bottom: 60, left: 180};

// Inner Dimensions
const w = width - margin.left - margin.right;
const h = height - margin.top - margin.bottom;

// Page text
const CHART_ID = "q3-chart";
const TITLE = "Q3: In Collection vs On View";
const QUESTION = "Does the Met disproportionately display certain regions or periods?";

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

// Buttons
const controls = container.insert("div", "svg")
  .style("display", "flex")
  .style("justify-content", "center")
  .style("gap", "10px");;  

const regionBtn = controls.append("button").text("Region")
  .on("click", () => { 
    draw(summarize(data, "region")); 
    setActive(regionBtn); 
  });

const periodBtn = controls.append("button")
  .text("Time period")
  .on("click", () => { 
    draw(summarize(data, "period")); 
    setActive(periodBtn);
   });

function setActive(btn) {
  controls.selectAll("button")
  .style("font-weight", 400)
  .style("background", null);
  btn.style("font-weight", 700)
  .style("background", "#ddd");
}
setActive(regionBtn); 
// Tooltip
const tooltip = d3.select("#chart")
  .append("div")
  .attr("class", "tooltip");

function showTooltip(event, html) {
  const box = document.getElementById("chart").getBoundingClientRect();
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
console.table(data.slice(0, 10));

// Functions for Interaction
function summarize(data, key) {
  const groups = d3.rollups(
    data,
    rows => ({ 
      objects: d3.sum(rows, d => d.objects), 
      onView: d3.sum(rows, d => d.on_view) }),
    d => d[key]
  );
  const totalObjects = d3.sum(groups, ([, g]) => g.objects);
  const totalOnView = d3.sum(groups, ([, g]) => g.onView);

  return groups.map(([name, g]) => ({
    name,
    objects: g.objects,
    onView: g.onView,
    collectionShare: g.objects / totalObjects, 
    onViewShare: g.onView / totalOnView, 
    rate: g.onView / g.objects  
  }));
}

function dodge(items, minGap = 14) {
  items.sort((a, b) => a.y - b.y);
  for (let i = 1; i < items.length; i++) {
    if (items[i].y - items[i - 1].y < minGap) items[i].y = items[i - 1].y + minGap;
  }
  return items;
}

const byRegion = summarize(data, "region");

// Scales
const xLeft = 100, 
xRight = w-280;
const y = d3.scaleLinear()
  .domain([0, 0.51])
  .range([h, 0]);

const regionColor = d3.scaleOrdinal()
  .domain(["Europe", "North America", "Middle East & North Africa", "East & Southeast Asia", "Latin America & Caribbean", "South & Central Asia", "Sub-Saharan Africa", "Oceania"])
  .range(d3.schemeTableau10)
  .unknown("#999");

const periodOrder = ["Before 1000 BCE", "1000–1 BCE", "1–500", "500–1000", "1000–1300", "1300–1500", "1500–1700", "1700–1800", "1800–1900", "1900–present"];

const periodColor = d3.scaleOrdinal()
  .domain(periodOrder)
  .range(d3.schemeTableau10)
  .unknown("#999");    
// .range(d3.quantize(t => d3.interpolateBlues(0.35 + 0.65 * t), periodOrder.length))
const color = name => regionColor
  .domain()
  .includes(name) ? regionColor(name) : periodColor(name);

// Axes
g.append("line")
  .attr("x1", xRight) 
  .attr("x2", xRight)
  .attr("y1", h) 
  .attr("y2", 0)
  .attr("stroke", "black") 
  .attr("stroke-width", 1); 

  g.append("text")
  .attr("x", xLeft)
  .attr("y", -20)     
  .attr("text-anchor", "middle")
  .attr("font-size", 13)
  .attr("font-weight", 600)
  .attr("fill", "black")
  .text("Share of Total Collection");

  g.append("text")
  .attr("x", xLeft)
  .attr("y", -8)     
  .attr("text-anchor", "middle")
  .attr("font-size", 10)
  .attr("font-weight", 300)
  .attr("fill", "black")
  .text("502,913 total objects");

g.append("line")
  .attr("x1", xLeft) 
  .attr("x2", xLeft)
  .attr("y1", h) 
  .attr("y2", 0)
  .attr("stroke", "black") 
  .attr("stroke-width", 1); 

g.append("text")
  .attr("x", xRight)
  .attr("y", -20)
  .attr("text-anchor", "middle")
  .attr("font-size", 13)
  .attr("font-weight", 600)
  .attr("fill", "black")
  .text("Share of On View");

g.append("text")
  .attr("x", xRight)
  .attr("y", -8)
  .attr("text-anchor", "middle")
  .attr("font-size", 10)
  .attr("font-weight", 300)
  .attr("fill", "black")
  .text("44,833 total objects");
  

// Draw Function
function draw(rows) {
  y.domain([0, d3.max(rows, d => Math.max(d.collectionShare, d.onViewShare))]).nice();

  const lines = g.selectAll("g.slope")
    .data(rows, d => d.name)
    .join("g")
      .attr("class", "slope");

  lines.selectAll("*").remove();

  lines.append("line")
    .attr("x1", xLeft)
    .attr("y1", d => y(d.collectionShare))
    .attr("x2", xRight)
    .attr("y2", d => y(d.onViewShare))
    .attr("stroke", d => color(d.name))
    .attr("stroke-width", 2);

  lines.append("circle")
    .attr("cx", xLeft)
    .attr("cy", d => y(d.collectionShare))
    .attr("r", 4)
    .attr("fill", d => color(d.name));

  lines.append("circle")
    .attr("cx", xRight)
    .attr("cy", d => y(d.onViewShare))
    .attr("r", 4)
    .attr("fill", d => color(d.name));
  
  lines.append("line")
    .attr("x1", xLeft).attr("y1", d => y(d.collectionShare))
    .attr("x2", xRight).attr("y2", d => y(d.onViewShare))
    .attr("stroke", "transparent")
    .attr("stroke-width", 14);

  lines
    .on("mousemove", (event, d) => showTooltip(event,
      `<b>${d.name}</b><br>` +
      `${d3.format(",")(d.onView)} of ${d3.format(",")(d.objects)} objects on view ` +
      `(<b>${d3.format(".1%")(d.rate)}</b>)<br>` +
      `${d3.format(".1%")(d.collectionShare)} of the collection · ` +
      `${d3.format(".1%")(d.onViewShare)} of what's on view`))
    .on("mouseleave", hideTooltip);

  // right labels
  const rightLabels = dodge(rows.map(d => ({ d, y: y(d.onViewShare) })));
  g.selectAll("text.right")
    .data(rightLabels)
    .join("text")
      .attr("class", "right")
      .attr("x", xRight + 22)
      .attr("y", p => p.y + 4)
      .attr("font-size", 11)
      .text(p => `${d3.format(".1%")(p.d.onViewShare)} ${p.d.name}`);

  g.selectAll("line.right-leader").data(rightLabels)
    .join("line")
      .attr("class", "right-leader")
      .attr("x1", xRight + 4)
      .attr("x2", xRight + 20)
      .attr("y1", p => y(p.d.onViewShare))
      .attr("y2", p => p.y)
      .attr("stroke", "#999");

  // left labels
  const leftLabels = dodge(rows.map(d => ({ d, y: y(d.collectionShare) })));
  g.selectAll("text.left")
    .data(leftLabels)
    .join("text")
      .attr("class", "left")
      .attr("x", xLeft - 22)
      .attr("y", p => p.y + 4)
      .attr("text-anchor", "end")
      .attr("font-size", 11)
      .text(p => `${p.d.name} ${d3.format(".1%")(p.d.collectionShare)}`);

  g.selectAll("line.left-leader")
    .data(leftLabels)
    .join("line")
      .attr("class", "left-leader")
      .attr("x1", xLeft - 4) 
      .attr("x2", xLeft - 20)
      .attr("y1", p => y(p.d.collectionShare))
      .attr("y2", p => p.y)
      .attr("stroke", "#999");
  }

draw(byRegion);
