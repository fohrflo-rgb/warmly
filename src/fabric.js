// Draws knitting one pixel at a time. The page uses it for the preview, and the tests use it to take pretend photos.
export const RATIO = 0.82;            // a stitch is wider than it is tall
const LEAN = 0.62;                    // how far the legs of a stitch rise towards its sides
const noise = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const soft = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return (noise(i, j) * (1 - u) + noise(i + 1, j) * u) * (1 - v) + (noise(i, j + 1) * (1 - u) + noise(i + 1, j + 1) * u) * v; };
export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** Colour of the fabric at (x, y), counted in stitches and rows from the top left. Returns null beside the fabric. */
export function yarnAt(grid, colours, x, y, out) {
  const w = grid[0].length, h = grid.length, col = Math.floor(x); if (col < 0 || col >= w) return null;
  const u = x - col, side = Math.abs(2 * u - 1), yy = y + LEAN * (side - 0.5), row = Math.floor(yy);
  if (row < 0 || row >= h) return null;
  const c = colours[grid[row][col]], v = yy - row;
  const along = 1 - side, round = 1 - 0.55 * (2 * v - 1) ** 2, dip = Math.min(1, along * 5 + 0.45) * Math.min(1, side * 5 + 0.62);
  const twist = 0.93 + 0.07 * Math.sin((v * 2.2 + (u < 0.5 ? u : 1 - u) * 3.4) * 6.283 + noise(col, row) * 2);
  const fuzz = 0.9 + 0.2 * soft(x * 9, y * 9), hand = 0.95 + 0.1 * noise(col + 91, row + 17);
  const l = (0.52 + 0.52 * round) * dip * twist * fuzz * hand;
  out[0] = c[0] * l + 7 * (1 - l); out[1] = c[1] * l + 7 * (1 - l); out[2] = c[2] * l + 9 * (1 - l);
  return out;
}

/** Paints a flat panel into RGBA pixels, `px` pixels per stitch. `lit(col,row)` may brighten or fade a stitch. */
export function paint(grid, colours, px, lit) {
  const w = grid[0].length, h = grid.length, W = Math.round(w * px), H = Math.round(h * px * RATIO), data = new Uint8ClampedArray(W * H * 4), c = [0, 0, 0];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i + 0.5) / px, y = (j + 0.5) / (px * RATIO), o = (j * W + i) * 4;
    if (!yarnAt(grid, colours, x, y, c)) continue;
    const k = lit ? lit(Math.floor(x), Math.floor(y)) : 1;
    for (let q = 0; q < 3; q++) data[o + q] = k <= 1 ? c[q] * k : c[q] + (255 - c[q]) * (k - 1);
    data[o + 3] = 255;
  }
  return { data, width: W, height: H };
}

/** The plane mapping that takes the unit square's corners (tl, tr, br, bl) to four points. */
export function square(p) {
  const [a, b, c, d] = p, dx1 = b.x - c.x, dx2 = d.x - c.x, dy1 = b.y - c.y, dy2 = d.y - c.y, sx = a.x - b.x + c.x - d.x, sy = a.y - b.y + c.y - d.y;
  const det = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / det, h = (dx1 * sy - sx * dy1) / det;
  return [b.x - a.x + g * b.x, d.x - a.x + h * d.x, a.x, b.y - a.y + g * b.y, d.y - a.y + h * d.y, a.y, g, h, 1];
}
export function invert(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C;
  return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / D);
}
export const apply = (m, x, y) => { const k = m[6] * x + m[7] * y + m[8]; return { x: (m[0] * x + m[1] * y + m[2]) / k, y: (m[3] * x + m[4] * y + m[5]) / k }; };

/** A pretend phone photo: perspective, uneven light, cloth that will not lie flat, camera noise, soft focus. */
export function photograph(grid, colours, { width = 900, height = 1200, corners, ripple = 0.4, shade = 0.35, tint = [1, 1, 1], grain = 8, blur = 1, table = [122, 104, 88], seed = 1 }) {
  const m = invert(square(corners)), w = grid[0].length, h = grid.length, c = [0, 0, 0], raw = new Float32Array(width * height * 3), s = seed * 31.7;
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const p = apply(m, i + 0.5, j + 0.5), o = (j * width + i) * 3;
    let x = p.x * w, y = p.y * h;
    // The ripple fades towards the corners, which a person marks by hand.
    x += ripple * 2 * (soft(p.x * 3 + s, p.y * 3 + 7) - 0.5) * 2; y += ripple * 2 * (soft(p.x * 3 + 40, p.y * 3 + s) - 0.5) * 2;
    const inside = yarnAt(grid, colours, x, y, c), grainWood = 0.85 + 0.3 * soft(i / 90 + s, j / 7);
    const light = 1 - shade * soft(i / width * 1.6 + s, j / height * 1.6 + 3) * 1.4;
    for (let q = 0; q < 3; q++) raw[o + q] = (inside ? c[q] : table[q] * grainWood) * light * tint[q];
  }
  const out = new Uint8ClampedArray(width * height * 4), r = Math.round(blur);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) for (let q = 0; q < 3; q++) {
    let sum = 0, n = 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const X = i + a, Y = j + b; if (X >= 0 && Y >= 0 && X < width && Y < height) { sum += raw[(Y * width + X) * 3 + q]; n++; } }
    const e = noise(i * 3 + q + seed * 977, j + 13) + noise(i * 3 + q + 5000, j + seed * 31) - 1;
    out[(j * width + i) * 4 + q] = sum / n + e * grain * 1.6; out[(j * width + i) * 4 + 3] = 255;
  }
  return { data: out, width, height };
}
