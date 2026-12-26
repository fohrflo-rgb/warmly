// Reads a panel back from a photo. The person marks four corners; everything after that is arithmetic on the device.
import { MOTIFS, TILE } from "./motifs.js";
import { SIZES, STEP, frame, starAt, stitches } from "./panel.js";
import { solve } from "./code.js";
import { square } from "./fabric.js";

const FINE = 3;                                       // samples per stitch, each way
const FLAT = MOTIFS.map(m => { const f = m.flat().map(v => v ? 1 : -1), mean = f.reduce((a, b) => a + b) / 81; const z = f.map(v => v - mean), len = Math.hypot(...z); return z.map(v => v / len); });

/** Shrinks big photos by averaging, so that a stitch is a handful of pixels. */
export function shrink(img, most = 1100) {
  const k = Math.ceil(Math.max(img.width, img.height) / most); if (k <= 1) return img;
  const width = Math.floor(img.width / k), height = Math.floor(img.height / k), data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let q = 0; q < 4; q++) {
    let s = 0; for (let b = 0; b < k; b++) for (let a = 0; a < k; a++) s += img.data[((y * k + b) * img.width + x * k + a) * 4 + q];
    data[(y * width + x) * 4 + q] = s / (k * k);
  }
  return { data, width, height, scale: k };
}

// Running sums make the mean of any small box cheap.
function sums(img) {
  const W = img.width + 1, H = img.height + 1, s = [0, 1, 2].map(() => new Float64Array(W * H));
  for (let y = 1; y < H; y++) { const row = [0, 0, 0]; for (let x = 1; x < W; x++) for (let q = 0; q < 3; q++) { row[q] += img.data[((y - 1) * img.width + x - 1) * 4 + q]; s[q][y * W + x] = s[q][(y - 1) * W + x] + row[q]; } }
  return { s, W, H };
}

/** Samples the cloth on a fine grid between the corners. Returns colour means, FINE per stitch. With `cells`, only those are filled in. */
function unroll(sum, corners, w, h, cells) {
  const m = square(corners), cw = w * FINE, ch = h * FINE, out = [0, 1, 2].map(() => new Float32Array(cw * ch));
  const side = Math.sqrt(Math.abs((corners[2].x - corners[0].x) * (corners[3].y - corners[1].y) - (corners[3].x - corners[1].x) * (corners[2].y - corners[0].y)) / 2 / (w * h)), r = Math.max(1, side * 0.36);
  const { s, W, H } = sum, cl = (v, hi) => v < 0 ? 0 : v > hi ? hi : v;
  for (let n = 0, all = cells ? cells.length : cw * ch; n < all; n++) {
    const cell = cells ? cells[n] : n, i = cell % cw, j = (cell - i) / cw, u = (i + 0.5) / cw, v = (j + 0.5) / ch, k = m[6] * u + m[7] * v + 1, x = (m[0] * u + m[1] * v + m[2]) / k, y = (m[3] * u + m[4] * v + m[5]) / k;
    const x0 = cl(Math.round(x - r), W - 2), x1 = cl(Math.round(x + r), W - 1), y0 = cl(Math.round(y - r), H - 2), y1 = cl(Math.round(y + r), H - 1), area = Math.max(1, (x1 - x0) * (y1 - y0));
    for (let q = 0; q < 3; q++) out[q][cell] = (s[q][y1 * W + x1] - s[q][y0 * W + x1] - s[q][y1 * W + x0] + s[q][y0 * W + x0]) / area;
  }
  return { c: out, cw, ch };
}

const known = new Map();
function guide(key, size) {
  if (known.has(key)) return known.get(key);
  const f = frame(size), one = [], zero = [];
  f.forEach((row, y) => row.forEach((v, x) => { if (v === 1) one.push([x, y]); else if (v === 0) zero.push([x, y]); }));
  // The border has many stitches but is the first to curl away, so all of it together counts as much as the lice.
  const { w, h } = stitches(size), edge = ([x, y]) => !x || !y || x === w - 1 || y === h - 1, rim = one.filter(edge).length, k = (one.length - rim) / rim;
  const g = { one, zero, heavy: one.map(p => edge(p) ? k : 1), total: 2 * (one.length - rim), cells: Int32Array.from([...one, ...zero], ([x, y]) => (y * FINE + 1) * w * FINE + x * FINE + 1) }; known.set(key, g); return g;
}

/** Finds the direction in colour that separates the two yarns, using only stitches whose colour is known. */
function yarns(cloth, g, cells) {
  const at = ([x, y]) => (y * FINE + 1) * cloth.cw + x * FINE + 1, mean = [0, 1, 2].map(() => [0, 0]), spread = [0, 0, 0];
  const groups = [[0, g.zero, null, g.zero.length], [1, g.one, g.heavy, g.total]];
  for (const [k, list, heavy, total] of groups) for (let q = 0; q < 3; q++) mean[q][k] = list.reduce((a, p, i) => a + cloth.c[q][at(p)] * (heavy ? heavy[i] : 1), 0) / total;
  for (const [k, list, heavy, total] of groups) for (let q = 0; q < 3; q++) list.forEach((p, i) => { spread[q] += (cloth.c[q][at(p)] - mean[q][k]) ** 2 * (heavy ? heavy[i] : 1) / total / 2; });
  const dir = mean.map((m, q) => (m[1] - m[0]) / (spread[q] + 25));
  const tone = new Float32Array(cloth.cw * cloth.ch); for (let n = 0, all = cells ? cells.length : tone.length; n < all; n++) { const i = cells ? cells[n] : n; tone[i] = cloth.c[0][i] * dir[0] + cloth.c[1][i] * dir[1] + cloth.c[2][i] * dir[2]; }
  // How cleanly do the known stitches fall into two groups? Both groups weigh the same.
  let a = 0, b = 0, va = 0, vb = 0; g.one.forEach((p, i) => { a += tone[at(p)] * g.heavy[i]; }); for (const p of g.zero) b += tone[at(p)]; a /= g.total; b /= g.zero.length;
  g.one.forEach((p, i) => { va += (tone[at(p)] - a) ** 2 * g.heavy[i]; }); for (const p of g.zero) vb += (tone[at(p)] - b) ** 2;
  return { tone, tint: [0, 1].map(k => mean.map(m => m[k])), clear: (a - b) / Math.sqrt((va / g.total + vb / g.zero.length) / 2 + 1e-6) };
}

function fit(sum, corners, key, size) { const { w, h } = stitches(size), cloth = unroll(sum, corners, w, h); return { cloth, ...yarns(cloth, guide(key, size)) }; }
/** How well the border and the lice line up. Looks only at stitches whose colour is known, which makes searching quick. */
function clarity(sum, corners, key, size) { const { w, h } = stitches(size), g = guide(key, size); return yarns(unroll(sum, corners, w, h, g.cells), g, g.cells).clear; }

/** Nudges roughly marked corners until the border and the lice line up. */
function snap(sum, corners, key, size) {
  let best = clarity(sum, corners, key, size), at = corners; const { w } = stitches(size);
  const unit = Math.hypot(corners[1].x - corners[0].x, corners[1].y - corners[0].y) / w;
  for (const step of [1.6, 0.8, 0.4, 0.2]) for (let again = true, n = 0; again && n < 4; n++) {
    again = false;
    for (let c = 0; c < 4; c++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const tryAt = at.map((p, i) => i === c ? { x: p.x + dx * step * unit, y: p.y + dy * step * unit } : p), clear = clarity(sum, tryAt, key, size);
      if (clear > best) { best = clear; at = tryAt; again = true; }
    }
  }
  return { ...fit(sum, at, key, size), corners: at };
}

/** Compares every star's place with all 32 stars, allowing the cloth to have shifted by up to a stitch and a half. */
function stars({ cloth, tone }, size) {
  const n = size.cols * size.rows, symbols = [], sure = [], match = [], z = new Float32Array(81), reach = Math.round(1.67 * FINE);
  for (let t = 0; t < n; t++) {
    const s = starAt(size, t), score = new Float32Array(32).fill(-1);
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
      let mean = 0, k = 0;
      for (let b = 0; b < TILE; b++) for (let a = 0; a < TILE; a++) { const X = (s.x + a) * FINE + 1 + dx, Y = (s.y + b) * FINE + 1 + dy; mean += z[k++] = tone[Y * cloth.cw + X]; }
      mean /= 81; let len = 0; for (k = 0; k < 81; k++) { z[k] -= mean; len += z[k] * z[k]; } len = Math.sqrt(len) || 1;
      const cost = 0.012 * (Math.abs(dx) + Math.abs(dy)) / FINE;
      for (let m = 0; m < 32; m++) { let d = 0; const f = FLAT[m]; for (k = 0; k < 81; k++) d += f[k] * z[k]; d = d / len - cost; if (d > score[m]) score[m] = d; }
    }
    let first = 0; for (let m = 1; m < 32; m++) if (score[m] > score[first]) first = m;
    let second = -1; for (let m = 0; m < 32; m++) if (m !== first && score[m] > second) second = score[m];
    symbols.push(first); sure.push(score[first] - second); match.push(score[first]);
  }
  return { symbols, sure, match };
}

export const turn = (corners, k) => corners.map((_, i) => corners[(i + k) % 4]);
const grow = (c, by) => { const x = c.reduce((a, p) => a + p.x, 0) / 4, y = c.reduce((a, p) => a + p.y, 0) / 4; return c.map(p => ({ x: p.x + (p.x - x) * by * 2, y: p.y + (p.y - y) * by * 2 })); };
const middle = list => list.slice().sort((a, b) => a - b)[list.length >> 1];

/** Reads a photo. Corners go around the panel, starting anywhere. Tries every size and every way up. */
export function read(img, corners) {
  const small = shrink(img), k = small.scale ?? 1, sum = sums(small), pts = corners.map(p => ({ x: p.x / k, y: p.y / k })), guesses = [];
  // Points must run clockwise on screen; a person may have gone the other way round.
  const area = pts.reduce((a, p, i) => { const q = pts[(i + 1) % 4]; return a + p.x * q.y - q.x * p.y; }, 0), round = area < 0 ? [pts[0], pts[3], pts[2], pts[1]] : pts;
  for (const [key, size] of Object.entries(SIZES)) for (let r = 0; r < 4; r++) { const c = turn(round, r); guesses.push({ key, size, c, clear: clarity(sum, c, key, size) }); }
  guesses.sort((a, b) => b.clear - a.clear);
  let nearest = null, best = null;
  // If the first round fails, the marks may sit a stitch inside or outside the border: start again from there.
  const tries = [...guesses, ...[1.4, -1.4].flatMap(by => guesses.map(g => ({ ...g, by })))];
  for (const [i, g] of tries.entries()) {
    if (i === guesses.length) { if (best) break; guesses.sort((a, b) => b.snapped - a.snapped); guesses.forEach((g, r) => { g.rank = r; }); }
    if (g.by && guesses.find(o => o.key === g.key && o.c === g.c).rank > 3) continue;
    const f = snap(sum, g.by ? grow(g.c, g.by / stitches(g.size).w) : g.c, g.key, g.size); if (!g.by) g.snapped = f.clear;
    const s = stars(f, g.size), typical = middle(s.match), found = f.corners.map(p => ({ x: p.x * k, y: p.y * k }));
    if (!nearest || typical > nearest.typical) nearest = { typical, key: g.key, ...s, corners: found };
    if (typical < 0.45) continue;                     // not stars at all: do not let chance answer
    const m = solve(s.symbols, s.sure); if (!m) continue;
    // Held the wrong way up, stars still look like stars. A reading that needed many repairs has to beat the others.
    if (!best || m.repaired.length < best.repaired.length) best = { ok: true, ...m, tint: f.tint, size: g.key, sure: s.sure, match: s.match, corners: found };
    if (best.repaired.length <= 3) break;
  }
  if (best) return best;
  return { ok: false, looksLikeStars: nearest.typical >= 0.45, ...nearest };
}

// ---- Finding the panel without help
/** The four points of a cloud's outline that enclose the largest area. */
function fourOf(points) {
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), p = points.slice().sort((a, b) => a.x - b.x || a.y - b.y), half = list => { const h = []; for (const q of list) { while (h.length > 1 && cross(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  const hull = [...half(p), ...half(p.reverse())], n = hull.length; if (n < 4) return null;
  let best = 0, out = null;
  for (let a = 0; a < n; a++) for (let c = a + 2; c < n; c++) {
    let up = 0, ui = -1, down = 0, di = -1;
    for (let k = 0; k < n; k++) { const d = cross(hull[a], hull[c], hull[k]); if (d > up) { up = d; ui = k; } if (d < down) { down = d; di = k; } }
    if (ui >= 0 && di >= 0 && up - down > best) { best = up - down; out = [hull[a], hull[di], hull[c], hull[ui]]; }
  }
  return out;
}

/** Marks where a photo looks like two-colour knitting: strong colour changes everywhere within a stitch or two. */
function patches(img, r) {
  const { width: W, height: H, data } = img, w = W + 1, one = [0, 1, 2].map(() => new Float64Array(w * (H + 1))), two = new Float64Array(w * (H + 1));
  for (let y = 0; y < H; y++) { const a = [0, 0, 0]; let b = 0; for (let x = 0; x < W; x++) { for (let q = 0; q < 3; q++) { const v = data[(y * W + x) * 4 + q]; a[q] += v; b += v * v; one[q][(y + 1) * w + x + 1] = one[q][y * w + x + 1] + a[q]; } two[(y + 1) * w + x + 1] = two[y * w + x + 1] + b; } }
  const box = (s, x0, y0, x1, y1) => s[y1 * w + x1] - s[y0 * w + x1] - s[y1 * w + x0] + s[y0 * w + x0], dev = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1), n = (x1 - x0) * (y1 - y0); let v = box(two, x0, y0, x1, y1) / n, light = 0;
    for (let q = 0; q < 3; q++) { const m = box(one[q], x0, y0, x1, y1) / n; v -= m * m; light += m; } dev[y * W + x] = Math.sqrt(Math.max(0, v)) / (light / 3 + 30);
  }
  // Otsu's threshold: the split that separates calm from busy best.
  const top = dev.reduce((a, b) => Math.max(a, b), 0) || 1, hist = new Float64Array(64); for (const v of dev) hist[Math.min(63, Math.floor(v / top * 64))]++;
  let all = 0, wB = 0, sB = 0, best = 0, cut = 0; hist.forEach((c, i) => { all += c * i; }); hist.forEach((c, i) => { wB += c; sB += c * i; const wF = W * H - wB; if (!wB || !wF) return; const g = wB * wF * (sB / wB - (all - sB) / wF) ** 2; if (g > best) { best = g; cut = i + 1; } });
  const busy = Uint8Array.from(dev, v => v / top * 64 >= cut ? 1 : 0), seen = new Uint8Array(W * H); let largest = [];
  for (let s = 0; s < W * H; s++) if (busy[s] && !seen[s]) { const stack = [s], part = []; seen[s] = 1; while (stack.length) { const i = stack.pop(), x = i % W; part.push(i); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && busy[j] && !seen[j]) { seen[j] = 1; stack.push(j); } } if (part.length > largest.length) largest = part; }
  return largest.length < W * H * 0.01 ? null : fourOf(largest.filter(i => { const x = i % W; return !x || x === W - 1 || !busy[i - 1] || !busy[i + 1]; }).map(i => ({ x: i % W + 0.5, y: Math.floor(i / W) + 0.5 })));
}
/** Moves each side of a four-cornered shape in or out by its own number of pixels. */
function slide(c, by) {
  const line = c.map((p, i) => { const q = c[(i + 1) % 4], l = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = (q.y - p.y) / l, ny = -(q.x - p.x) / l; return { nx, ny, d: nx * p.x + ny * p.y + by[i] }; });
  return c.map((p, i) => { const a = line[(i + 3) % 4], b = line[i], det = a.nx * b.ny - a.ny * b.nx; return Math.abs(det) < 0.05 ? p : { x: (a.d * b.ny - a.ny * b.d) / det, y: (a.nx * b.d - a.d * b.nx) / det }; });
}

/** Looks for a panel. Returns its corners, or null when nothing in the photo has stars in the right places. */
export function find(img) {
  const mid = shrink(img), k = mid.scale ?? 1, sum = sums(mid), tiny = shrink(mid, 380), t = tiny.scale ?? 1; let best = null;
  for (const r of [4, 7]) {
    const four = patches(tiny, r); if (!four) continue;
    const start = four.map(p => ({ x: p.x * t, y: p.y * t }));
    for (const [key, size] of Object.entries(SIZES)) for (let q = 0; q < 2; q++) {
      const c = turn(start, q), { w, h } = stitches(size), len = i => Math.hypot(c[(i + 1) % 4].x - c[i].x, c[(i + 1) % 4].y - c[i].y), ratio = (len(1) + len(3)) / (len(0) + len(2)) / (h * 0.82 / w); if (ratio < 0.55 || ratio > 1.8) continue;
      const unit = (len(0) + len(2)) / 2 / w; let by = [0, 0, 0, 0], here = clarity(sum, c, key, size);
      // The busy area is a little too large or too small. Slide the sides until the border sits on the border.
      for (let d = -5; d <= 3; d += 0.5) { const f = clarity(sum, slide(c, Array(4).fill(d * unit)), key, size); if (f > here) { here = f; by = Array(4).fill(d * unit); } }
      for (const step of [2, 1, 0.5]) for (let n = 0; n < 2; n++) for (let i = 0; i < 4; i++) for (const s of [-2, -1, 1, 2]) { const b = by.slice(); b[i] += s * step * unit; const f = clarity(sum, slide(c, b), key, size); if (f > here) { here = f; by = b; } }
      // Loose cloth lets the table show through at the border, so the stars have the last word, not the border.
      const look = corners => { const f = snap(sum, corners, key, size), typical = middle(stars(f, size).match); if (!best || typical > best.typical) best = { typical, key, corners: f.corners.map(p => ({ x: p.x * k, y: p.y * k })) }; };
      look(slide(c, by));
      // A table in the colour of the ground yarn hides the border. Then try the outline itself, a little in and out.
      for (const d of [0, -1, 1]) if (best.typical < 0.6) look(slide(c, Array(4).fill(d * unit)));
    }
    if (best?.typical > 0.8) break;
  }
  return best && best.typical > 0.6 ? best : null;
}

/** Reads a chart whose stitches are known one by one, mistakes included. */
export function readGrid(grid, key) {
  const size = SIZES[key], symbols = [], sure = [];
  for (let t = 0; t < size.cols * size.rows; t++) {
    const s = starAt(size, t), wrong = MOTIFS.map(m => { let d = 0; for (let b = 0; b < TILE; b++) for (let a = 0; a < TILE; a++) if (m[b][a] !== grid[s.y + b][s.x + a]) d++; return d; });
    const first = wrong.indexOf(Math.min(...wrong)), rest = Math.min(...wrong.filter((_, i) => i !== first)); symbols.push(first); sure.push(rest - wrong[first]);
  }
  return { ...(solve(symbols, sure) ?? { failed: true }), symbols, sure };
}
