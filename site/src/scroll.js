// Scroll-driven drawing for the story page.
//
// import {onScrub, pin, isNarrow} from "./scroll.js";
//
// onScrub(node, draw)       calls draw(0..1) as the node rises through the screen
// pin(figure, draw, {...})  holds a figure still while the reader scrolls, calling draw(0..1)
//
// Both only animate inside the story (main.story). Everywhere else, with reduced motion, and in
// print, draw(1) is called straight away, so draw(1) must always be the complete chart.
// Progress never runs backwards: once something is drawn it stays drawn.

export const clamp01 = t => Math.max(0, Math.min(1, t));
export const phase = (t, start, end) => clamp01((t - start) / (end - start));   // a slice of 0..1 as its own 0..1
export const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;

export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Phones: charts are laid out in a ~340-unit-wide drawing instead of being shrunk or scrolled sideways
export const isNarrow = window.innerWidth <= 650;

const watchers = new Set();
let queued = false;
function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    for (const watch of watchers) watch();
  });
}

// Runs fn now and on every frame in which the page scrolled or changed size
export function onScrollFrame(fn) {
  if (!watchers.size) {
    window.addEventListener("scroll", schedule, {passive: true});
    window.addEventListener("resize", schedule);
    // charts load at different times and push each other down the page
    new ResizeObserver(schedule).observe(document.body);
  }
  watchers.add(fn);
  fn();
  return () => watchers.delete(fn);
}

const animates = node => !reducedMotion && node.closest("main.story");

function drive(progress, draw) {
  let shown = -1;
  const stop = onScrollFrame(() => {
    const t = clamp01(progress());
    if (t <= shown) return;
    draw(shown = t);
    if (t === 1) queueMicrotask(() => stop());
  });
  window.addEventListener("beforeprint", () => { if (shown < 1) draw(shown = 1); });
}

// from / to: where the top of the node sits, as a share of screen height, at progress 0 and 1
export function onScrub(node, draw, {from = 0.85, to = 0.3} = {}) {
  if (!animates(node)) return draw(1);
  drive(() => {
    const vh = window.innerHeight;
    // the end of the page may not leave enough scrolling to lift the node all the way up
    const left = document.documentElement.scrollHeight - vh - window.scrollY;
    return left < 2 ? 1 : (vh * from - node.getBoundingClientRect().top) / (vh * (from - to));
  }, draw);
}

// Holds `figure` in place for `length` screens. `focus` is the part that has to be visible meanwhile
// (default: the whole figure); when it doesn't fit on the screen the figure scrubs without pinning.
export function pin(figure, draw, {length = 1, focus = figure} = {}) {
  if (!animates(figure)) return draw(1);

  const vh = document.documentElement.clientHeight;
  const box = figure.getBoundingClientRect(), part = focus.getBoundingClientRect();
  const above = part.top - box.top, tall = part.height;
  if (tall > vh - 16) return onScrub(focus, draw, {from: 0.7, to: 0.05});

  // Show the figure from its title if that fits, otherwise just far enough down to fit the focus
  const top = Math.min(12, vh - 12 - above - tall);
  const track = document.createElement("div");
  track.className = "pin-track";
  const room = document.createElement("div");
  room.className = "pin-room";
  room.style.height = `${Math.round(length * vh)}px`;
  figure.before(track);
  track.append(figure, room);
  figure.style.position = "sticky";
  figure.style.top = `${top}px`;

  drive(() => (top - track.getBoundingClientRect().top - parseFloat(getComputedStyle(figure).marginTop)) / room.offsetHeight, draw);
}

// A left-to-right (or top-to-bottom) wipe for an SVG group: returns a function taking 0..1
let wipes = 0;
export function wipe(group, x, y, w, h, direction = "right") {
  const svg = group.node().ownerSVGElement;
  const id = `wipe-${++wipes}`;
  const rect = d3.select(svg).append("clipPath").attr("id", id).append("rect")
    .attr("x", x).attr("y", y).attr("width", w).attr("height", h);
  return t => {
    if (t >= 1) { group.attr("clip-path", null); return; }
    group.attr("clip-path", `url(#${id})`);
    rect.attr(direction === "right" ? "width" : "height", (direction === "right" ? w : h) * t);
  };
}

// Leader lines from a chart to its artworks are traced downward with the reader
export function traceDown(layer) {
  const node = layer.node();
  if (!animates(node)) return;
  let max = 0;
  onScrollFrame(() => {
    const box = node.getBoundingClientRect();
    max = Math.max(max, clamp01((window.innerHeight * 0.8 - box.top) / box.height));
    node.style.clipPath = max < 1 ? `inset(0 0 ${(1 - max) * 100}% 0)` : "none";
  });
}
