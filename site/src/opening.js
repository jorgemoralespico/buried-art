// The opening of the story: a wall of small framed works, one for every 500 objects in the data.
// Scrolling drops everything that isn't on view through the gallery floor.
// Data: q3_on_view_region_period.csv (the same table as Fig. 2)

import {regionColor} from "./paint.js";
import {onScrollFrame, reducedMotion, isNarrow, clamp01, phase, easeInOut} from "./scroll.js";

const DATA_PATH = "/data/q3_on_view_region_period.csv";
const OBJECTS_PER_FRAME = 500;
const EARTH = "#3a281b";
const GILT = "#8f6a1c";

const opening = document.querySelector(".opening");
const stage = opening.querySelector(".opening-stage");
const canvas = stage.querySelector("canvas");
const header = stage.querySelector(".site-header");
const captions = Object.fromEntries([...stage.querySelectorAll("[data-caption]")].map(el => [el.dataset.caption, el]));
const ctx = canvas.getContext("2d");

const data = await d3.csv(DATA_PATH, d3.autoType);

// Share out `count` frames between the regions in proportion to their objects (largest remainder)
function frameColors(value) {
  const totals = d3.rollups(data, rows => d3.sum(rows, value), d => d.region);
  const sum = d3.sum(totals, d => d[1]);
  const count = Math.round(sum / OBJECTS_PER_FRAME);
  const shares = totals.map(([region, n]) => ({region, exact: n / sum * count}));
  shares.forEach(s => { s.n = Math.floor(s.exact); });
  const left = count - d3.sum(shares, s => s.n);
  shares.sort((a, b) => (b.exact % 1) - (a.exact % 1)).slice(0, left).forEach(s => { s.n++; });
  return shares.flatMap(s => Array(s.n).fill(regionColor(s.region)));
}

const random = d3.randomLcg(0.42);
const shuffle = d3.shuffler(random);
const make = onView => color => ({
  onView, color,
  w: 0.52 + random() * 0.36, h: 0.52 + random() * 0.36,   // as a share of the cell
  tilt: (random() - 0.5) * 0.5,                            // how it comes to rest in storage
  dx: (random() - 0.5) * 0.2, dy: (random() - 0.5) * 0.2,
  delay: random(),
});
const hung = shuffle(frameColors(d => d.on_view)).map(make(true));
const buried = shuffle(frameColors(d => d.objects - d.on_view)).map(make(false));
const frames = shuffle([...hung, ...buried]);

let W, H, cell, floorY;

// Largest square cell that fits n frames into a w × h area
function fitCell(n, w, h) {
  let c = Math.sqrt(w * h / n);
  while (Math.floor(w / c) * Math.floor(h / c) < n) c -= 0.05;
  return c;
}

function layout() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  W = stage.clientWidth;
  H = stage.clientHeight;
  canvas.width = W * ratio;
  canvas.height = H * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  const head = {top: header.offsetTop, bottom: header.offsetTop + header.offsetHeight, left: header.offsetLeft, width: header.offsetWidth};
  const introTop = head.bottom + 18;
  captions.all.style.top = `${introTop}px`;
  const wallTop = introTop + captions.all.offsetHeight + 18;

  // Where the works on view hang: beside the title, or under it on phones
  const hungCols = isNarrow ? 18 : 15, hungRows = Math.ceil(hung.length / hungCols);
  const labelRoom = isNarrow ? 54 : 72;
  floorY = isNarrow ? head.bottom + 164 : Math.max(head.bottom + 64, H * 0.42);
  cell = Math.min(
    fitCell(frames.length, W, H - wallTop),
    fitCell(buried.length, W, H - floorY - labelRoom - 8));

  const hungArea = isNarrow
    ? {left: head.left, width: head.width, top: head.bottom + 14, height: 92}
    : {left: head.left + head.width * 0.52, width: head.width * 0.48, top: 36, height: floorY - 36 - 36};
  const step = Math.min(hungArea.width / hungCols, hungArea.height / hungRows, cell * 1.9);
  const hungLeft = isNarrow ? hungArea.left : hungArea.left + hungArea.width - step * hungCols;
  const hungTop = hungArea.top + (hungArea.height - step * hungRows) / 2;

  const spread = (list, left, top, w, h, x, y) => {
    const cols = Math.floor(w / cell), rows = Math.ceil(list.length / cols);
    const sx = w / cols, sy = Math.min(h / rows, sx * 1.6);
    list.forEach((f, i) => {
      const row = Math.floor(i / cols);
      const inRow = row === rows - 1 ? list.length - row * cols : cols;   // center a short last row
      f[x] = left + (w - inRow * sx) / 2 + (i % cols + 0.5) * sx;
      f[y] = top + (row + 0.5) * sy;
    });
  };
  spread(frames, 0, wallTop, W, H - wallTop, "x0", "y0");
  // Pair each frame with a place in its own column, so frames drop straight down instead of crossing
  const byColumn = (list, cols) => {
    const rows = Math.ceil(list.length / cols), short = rows * cols - list.length;
    const sorted = [...list].sort((a, b) => a.x0 - b.x0);
    const slots = [];
    const gap = Math.floor(short / 2);
    for (let c = 0; c < cols; c++) {
      const inColumn = c < gap || c >= cols - (short - gap) ? rows - 1 : rows;
      sorted.splice(0, inColumn).sort((a, b) => a.y0 - b.y0)
        .forEach((f, r) => { slots[r === rows - 1 ? r * cols + c - gap : r * cols + c] = f; });
    }
    return slots;
  };
  spread(byColumn(buried, Math.floor(W / cell)), 0, floorY + labelRoom, W, H - floorY - labelRoom - 8, "x1", "y1");
  byColumn(hung, hungCols).forEach((f, i) => {
    f.x1 = hungLeft + (i % hungCols + 0.5) * step;
    f.y1 = hungTop + (Math.floor(i / hungCols) + 0.5) * step;
  });

  captions.view.style.top = `${floorY - 12}px`;
  captions.storage.style.top = `${floorY + 12}px`;
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);

  // The ground comes up to the gallery floor
  const rise = easeInOut(phase(t, 0.08, 0.5));
  const groundY = H + (floorY - H) * rise;
  if (rise > 0) {
    ctx.fillStyle = EARTH;
    ctx.fillRect(0, groundY, W, H - groundY);
    ctx.fillStyle = "#c8951e";
    ctx.fillRect(0, groundY - 3, W, 3);
  }

  for (const f of frames) {
    const start = (f.onView ? 0.3 : 0.1) + f.delay * 0.25;
    const p = phase(t, start, start + 0.38);
    const move = f.onView ? easeInOut(p) : p * p;                  // hung with care; dropped by gravity
    const x = f.x0 + (f.x1 - f.x0) * move + f.dx * cell;
    const y = f.y0 + (f.y1 - f.y0) * move + f.dy * cell;
    const w = f.w * cell, h = f.h * cell;
    const lost = f.onView ? 0 : phase(p, 0.55, 1);
    ctx.save();
    ctx.translate(x, y);
    if (!f.onView) ctx.rotate(f.tilt * move);
    ctx.globalAlpha = 1 - 0.78 * lost;
    ctx.fillStyle = f.color;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.globalAlpha = 1 - 0.35 * lost;
    ctx.lineWidth = Math.max(0.8, cell * 0.06);
    ctx.strokeStyle = GILT;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }

  captions.all.style.opacity = 1 - phase(t, 0.05, 0.18);
  captions.view.style.opacity = phase(t, 0.72, 0.85);
  captions.storage.style.opacity = phase(t, 0.6, 0.73);
}

const progress = () => reducedMotion ? 1
  : clamp01(-opening.getBoundingClientRect().top / Math.max(1, opening.offsetHeight - stage.offsetHeight) / 0.88);

opening.classList.add("ready");
if (reducedMotion) opening.classList.add("still");
layout();
let last = -1;
onScrollFrame(() => {
  if (stage.clientWidth !== W || stage.clientHeight !== H) { layout(); last = -1; }
  const t = progress();
  if (t !== last) draw(last = t);
});
document.fonts?.ready.then(() => { layout(); draw(last = progress()); });
