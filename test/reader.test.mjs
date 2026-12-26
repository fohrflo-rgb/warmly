import test from "node:test"; import assert from "node:assert/strict";
import { SIZES, draw } from "../src/panel.js"; import { wrap, room, wordsToBody, bodyToWords } from "../src/code.js"; import { photograph } from "../src/fabric.js"; import { find, read, readGrid, turn } from "../src/reader.js";
import { scene, PAIRS } from "../tools/measure.mjs"; import { newKey, seal, open } from "../src/letter.js";
const make = (text, key) => draw(wrap(wordsToBody(text, room(SIZES[key].cols * SIZES[key].rows)), "words"), SIZES[key]);
test("reads every size, held any way up, corners marked in any order", () => {
  for (const key of Object.keys(SIZES)) for (const k of [0, 1, 2, 3]) {
    const s = scene(0.8, SIZES[key], PAIRS[k]), img = photograph(make("WARM HANDS ♥", key), s.colours, s.opt), c = k === 3 ? [...s.corners].reverse() : turn(s.corners, k), r = read(img, c);
    assert.ok(r.ok, key + k); assert.equal(bodyToWords(r.body), "WARM HANDS ♥"); assert.equal(r.size, key);
  }
});
test("a knitter forgets a row, or knits one twice", () => {
  for (const change of [g => g.splice(27, 1), g => g.splice(27, 0, g[27])]) {
    const g = make("COME HOME SOON", "mitten"); change(g); const s = scene(0.7, SIZES.mitten, PAIRS[1]), r = read(photograph(g, s.colours, s.opt), s.corners);
    assert.ok(r.ok); assert.equal(bodyToWords(r.body), "COME HOME SOON");
  }
});
test("a coffee stain that swallows whole stars", () => {
  const s = scene(0.7, SIZES.mitten, PAIRS[0]), img = photograph(make("COME HOME SOON", "mitten"), s.colours, s.opt);
  const mid = { x: (s.corners[0].x + s.corners[2].x) / 2, y: (s.corners[0].y + s.corners[2].y) / 2 };
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (Math.hypot(x - mid.x, y - mid.y) < 170) for (let q = 0; q < 3; q++) img.data[(y * img.width + x) * 4 + q] = [70, 45, 30][q];
  const r = read(img, s.corners); assert.ok(r.ok); assert.equal(bodyToWords(r.body), "COME HOME SOON"); assert.ok(r.repaired.length > 0);
});
test("says no to a photo without stars", () => {
  const { data, width, height } = photograph(Array.from({ length: 60 }, (_, y) => Array.from({ length: 43 }, (_, x) => (x >> 2) + (y >> 2) & 1)), [[230, 230, 230], [40, 60, 100]], { corners: [{ x: 100, y: 100 }, { x: 800, y: 100 }, { x: 800, y: 1000 }, { x: 100, y: 1000 }] });
  assert.equal(read({ data, width, height }, [{ x: 100, y: 100 }, { x: 800, y: 100 }, { x: 800, y: 1000 }, { x: 100, y: 1000 }]).ok, false);
});
test("a chart survives scattered slips, and says when it no longer does", () => {
  const g = make("FOR ANNA", "mitten"); for (let i = 0; i < 8; i++) for (let k = 0; k < 9; k++) g[2 + 10 * (i >> 2) + k][2 + 10 * (i % 4) + (k * 2) % 9] ^= 1;
  assert.equal(bodyToWords(readGrid(g, "mitten").body), "FOR ANNA");
  for (let y = 0; y < 35; y++) g[y] = g[y].map((_, x) => x * y & 1); assert.ok(readGrid(g, "mitten").failed);
});
test("a letter opens only with its own key", async () => {
  const k = newKey(14), s = await seal(k, { text: "hi" }); assert.deepEqual(await open(k, async p => p === s.place ? s.envelope : null), { text: "hi" });
  await assert.rejects(open(k, async () => s.envelope.slice(0, -6) + "AAAA==")); assert.ok(!s.envelope.includes("hi "));
});
test("finds the panel without help, on dark, light and coloured tables", () => {
  let ok = 0, n = 0; for (const table of [[122, 104, 88], [228, 226, 222], [38, 38, 42], [150, 50, 48]]) for (const key of Object.keys(SIZES)) {
    const s = scene(0.9, SIZES[key], PAIRS[n % 5]), img = photograph(make("FOR ANNA", key), s.colours, { ...s.opt, table }), f = find(img), r = f && read(img, f.corners); n++; if (r?.ok) { ok++; assert.equal(bodyToWords(r.body), "FOR ANNA"); }
  }
  assert.ok(ok >= n - 1, `${ok} of ${n}`);
});
test("finds nothing on an empty table", () => { const img = photograph([[0]], [[120, 100, 90], [0, 0, 0]], { corners: [{ x: -9, y: -9 }, { x: -8, y: -9 }, { x: -8, y: -8 }, { x: -9, y: -8 }] }); assert.equal(find(img), null); });
