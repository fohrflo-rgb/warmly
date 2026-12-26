import test from "node:test"; import assert from "node:assert/strict";
import { protect, repair, wrap, unwrap, solve, room, spell, wordsToBody, bodyToWords, PARITY } from "../src/code.js";
import { MOTIFS } from "../src/motifs.js"; import { SIZES, draw, longestFloat, stitches, runs } from "../src/panel.js";
let seed = 5; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return Math.floor(seed / 0x7fffffff * n) % n; };
const pick = (n, k) => { const s = new Set(); while (s.size < k) s.add(rnd(n)); return [...s]; };

test("motifs: 32, symmetric, at least 28 stitches apart", () => {
  assert.equal(MOTIFS.length, 32);
  for (const m of MOTIFS) for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { assert.equal(m[y][x], m[x][y]); assert.equal(m[y][x], m[y][8 - x]); }
  for (let a = 0; a < 32; a++) for (let b = 0; b < a; b++) assert.ok(MOTIFS[a].flat().filter((v, i) => v !== MOTIFS[b].flat()[i]).length >= 28);
});
test("repair: every mix of errors and gaps the code promises", () => {
  for (const n of [24, 30]) for (let gaps = 0; gaps <= PARITY; gaps++) for (let errs = 0; 2 * errs + gaps <= PARITY; errs++) for (let t = 0; t < 60; t++) {
    const w = protect(Array.from({ length: n - PARITY }, () => rnd(32))), bad = w.slice(), p = pick(n, gaps + errs);
    p.forEach((i, k) => { bad[i] = k < gaps ? rnd(32) : (bad[i] ^ (1 + rnd(31))); });
    const r = repair(bad, p.slice(0, gaps)); assert.ok(r, `${n} ${gaps} ${errs}`); assert.deepEqual(r.word, w);
  }
});
test("solve: kinds stay apart, and noise is almost never taken for a message", () => {
  const body = wordsToBody("Come home soon", 14), w = wrap(body, "words");
  assert.equal(unwrap(w).kind, "words"); assert.equal(unwrap(wrap(body, "key")).kind, "key"); assert.equal(bodyToWords(unwrap(w).body), "COME HOME SOON");
  let hits = 0; for (let t = 0; t < 4000; t++) if (solve(Array.from({ length: 24 }, () => rnd(32)), Array.from({ length: 24 }, () => rnd(1000)))) hits++;
  assert.ok(hits / 4000 < 0.02, "accidents " + hits);
});
test("solve: four wrong stars without a hint, six when they look doubtful", () => {
  const w = wrap(wordsToBody("Warm hands ♥", 14), "words");
  for (let t = 0; t < 200; t++) for (const k of [4, 6]) {
    const bad = w.slice(), sure = w.map(() => 50 + rnd(50)); for (const i of pick(24, k)) { bad[i] ^= 1 + rnd(31); if (k > 4) sure[i] = rnd(20); }
    assert.equal(bodyToWords(solve(bad, sure).body), "WARM HANDS ♥");
  }
});
test("spelling: people type more than the alphabet holds", () => {
  assert.equal(spell("Für dich, Zoë!"), "FUER DICH ZOE!"); assert.equal(spell("I’m ❤️"), "I'M ♥"); assert.equal(spell("Größe 42"), "GROESSE ");
});
test("panel: sizes hold enough stars, no float beyond seven stitches", () => {
  for (const s of Object.values(SIZES)) for (let t = 0; t < 300; t++) {
    const n = s.cols * s.rows; assert.ok(room(n) >= 14);
    const g = draw(Array.from({ length: n }, () => rnd(32)), s); assert.equal(g.length, stitches(s).h); assert.equal(g[0].length, stitches(s).w);
    assert.ok(longestFloat(g) <= 7, "float " + longestFloat(g)); assert.ok(g.flat().every(v => v === 0 || v === 1)); assert.equal(runs(g[0]).length, 1);
  }
});
