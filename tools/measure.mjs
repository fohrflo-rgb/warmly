// How much can a photo, or a knitter, get wrong before the message is lost? Prints the numbers used in the README.
import { SIZES, draw, stitches } from "../src/panel.js"; import { wrap, room, wordsToBody, bodyToWords } from "../src/code.js";
import { photograph, rgb, RATIO } from "../src/fabric.js"; import { read } from "../src/reader.js";
let seed = +process.argv[3] || 11; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
export const PAIRS = [["#e9e4da", "#27406b"], ["#f0e9dc", "#a3262c"], ["#2c3a38", "#d9b45a"], ["#8f9a94", "#2a2d34"], ["#d8a7a0", "#6b1f3a"]];
export function scene(level, size, pair) {
  const { w, h } = stitches(size), W = 1000, H = 1200, tall = h * RATIO / w, bw = Math.min(W * 0.72, H * 0.76 / tall), bh = bw * tall, cx = W / 2, cy = H / 2, j = () => (rnd() - 0.5) * bw * 0.1 * level;
  const a = (rnd() - 0.5) * 0.3 * level, turn = (x, y) => ({ x: cx + x * Math.cos(a) - y * Math.sin(a) + j(), y: cy + x * Math.sin(a) + y * Math.cos(a) + j() });
  const corners = [turn(-bw / 2, -bh / 2), turn(bw / 2, -bh / 2), turn(bw / 2, bh / 2), turn(-bw / 2, bh / 2)];
  return { corners, opt: { width: W, height: H, corners, ripple: 0.45 * level, shade: 0.35 * level, grain: 7 * level, blur: level > 1.5 ? 2 : 1, tint: [1, 0.96 - 0.05 * level * rnd(), 0.9 - 0.1 * level * rnd()], seed: Math.floor(rnd() * 999) }, unit: bw / w, colours: pair.map(rgb) };
}
if (import.meta.main) {
  const N = +process.argv[2] || 12, words = ["COME HOME SOON", "WARM HANDS ♥", "FOR ANNA", "I KEPT IT SAFE"];
  for (const [name, level, slips, tap] of [["calm photo", 0.5, 0, 0.5], ["phone photo", 1, 0, 1], ["phone photo, 40 wrong stitches", 1, 40, 1], ["bad photo", 1.7, 0, 1.5], ["very bad photo", 2.4, 20, 2]]) {
    let ok = 0, wrong = 0, ms = 0, rep = 0;
    for (let t = 0; t < N; t++) {
      const key = Object.keys(SIZES)[t % 3], size = SIZES[key], text = words[t % 4], grid = draw(wrap(wordsToBody(text, room(size.cols * size.rows)), "words"), size);
      for (let k = 0; k < slips; k++) { const y = Math.floor(rnd() * grid.length), x = Math.floor(rnd() * grid[0].length); grid[y][x] ^= 1; }
      const s = scene(level, size, PAIRS[t % 5]), img = photograph(grid, s.colours, s.opt);
      const marked = s.corners.map(p => ({ x: p.x + (rnd() - 0.5) * 2 * tap * s.unit, y: p.y + (rnd() - 0.5) * 2 * tap * s.unit }));
      const t0 = performance.now(), r = read(img, marked); ms += performance.now() - t0;
      if (r.ok && r.kind === "words" && bodyToWords(r.body) === text) { ok++; rep += r.repaired.length; } else if (r.ok) wrong++;
    }
    console.log(`${name}: ${ok}/${N} read, ${wrong} read wrongly, ${(rep / Math.max(1, ok)).toFixed(1)} stars repaired on average, ${Math.round(ms / N)} ms`);
  }
}
