// Lays the stars out as a knitting panel: a border, then stars with one plain stitch between them. The gaps carry
// single stitches at fixed places. Nordic knitters call them lice; here they also tell a photo where it is.
import { MOTIFS, TILE } from "./motifs.js";
export const STEP = TILE + 1;
export const SIZES = {
  mitten: { name: "Tall panel", cols: 4, rows: 6 },
  band: { name: "Wide band", cols: 8, rows: 3 },
  scarf: { name: "Long panel", cols: 5, rows: 6 },
};
export const stitches = s => ({ w: s.cols * STEP + 3, h: s.rows * STEP + 3 });

/** The stitches every panel of this size shares: 1 contrast, 0 ground, -1 for places inside a star. */
export function frame(size) {
  const { w, h } = stitches(size);
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    if (!x || !y || x === w - 1 || y === h - 1) return 1;
    const i = (x - 1) % STEP, j = (y - 1) % STEP;
    if (i && j) return -1;
    return (i % 5 === 0 && j % 5 === 0) ? 1 : 0;
  }));
}
export const starAt = (size, i) => ({ x: 2 + i % size.cols * STEP, y: 2 + Math.floor(i / size.cols) * STEP });
export function draw(symbols, size) {
  const g = frame(size);
  symbols.forEach((s, i) => { const { x, y } = starAt(size, i); for (let b = 0; b < TILE; b++) for (let a = 0; a < TILE; a++) g[y + b][x + a] = MOTIFS[s][b][a]; });
  return g;
}
/** Runs of one colour in a row, from the first stitch to the last. */
export function runs(row) { const out = []; for (const v of row) { if (out.length && out.at(-1).v === v) out.at(-1).n++; else out.push({ v, n: 1 }); } return out; }
export const longestFloat = grid => Math.max(...grid.slice(1, -1).flatMap(row => runs(row).map(r => r.n)));
