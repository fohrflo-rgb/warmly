// How often does the page find the panel in a photo by itself, on different tables?
import { SIZES, draw } from "../src/panel.js"; import { wrap, room, wordsToBody, bodyToWords } from "../src/code.js"; import { photograph } from "../src/fabric.js"; import { read, find } from "../src/reader.js"; import { scene, PAIRS } from "./measure.mjs";
const N = +process.argv[2] || 15, only = process.argv[3], tables = { wood: [122, 104, 88], white: [228, 226, 222], black: [38, 38, 42], blue: [70, 96, 140], red: [150, 50, 48] };
for (const level of [0.6, 1, 1.7]) { let line = `level ${level}: `;
  for (const [name, table] of Object.entries(tables)) { if (only && only !== name) continue; let ok = 0, wrong = 0, seen = 0, ms = 0; const miss = [];
    for (let t = 0; t < N; t++) { const key = Object.keys(SIZES)[t % 3], size = SIZES[key], s = scene(level, size, PAIRS[t % 5]), img = photograph(draw(wrap(wordsToBody("FOR ANNA", room(size.cols * size.rows)), "words"), size), s.colours, { ...s.opt, table });
      const t0 = performance.now(), f = find(img), r = f && read(img, f.corners); ms += performance.now() - t0; if (f) seen++; if (r?.ok && bodyToWords(r.body) === "FOR ANNA") ok++; else { if (r?.ok) wrong++; miss.push(key[0] + t % 5 + (f ? "+" + f.typical.toFixed(2) : "-")); } }
    line += `${name} ${ok}/${N}${wrong ? " WRONG " + wrong : ""} (${Math.round(ms / N)} ms${miss.length ? "; " + miss.join(" ") : ""})  `; }
  console.log(line); }
