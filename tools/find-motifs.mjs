// Searches the 32 star motifs. Every motif is 9 x 9, looks the same from all sides, never needs a yarn float
// longer than 7 stitches (gap column included), and differs from every other motif in at least MIN stitches.
const N = 9, orbit = new Map(), size = [];
for (let b = 0; b <= 4; b++) for (let a = 0; a <= b; a++) { orbit.set(a + "," + b, size.length); size.push(0); }
const at = (x, y) => { const p = Math.abs(x - 4), q = Math.abs(y - 4); return orbit.get(Math.min(p, q) + "," + Math.max(p, q)); };
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) size[at(x, y)]++;
const MIN = +process.argv[2] || 20, seedMax = +process.argv[3] || 400, EDGE = 3, RUN = 7;

function good(bits) {
  let on = 0; for (let i = 0; i < 15; i++) if (bits >> i & 1) on += size[i];
  if (on < 24 || on > 57) return false;
  const g = (x, y) => x < 0 || y < 0 || x >= N || y >= N ? 0 : bits >> at(x, y) & 1;
  let lone = 0;
  for (let y = 0; y < 5; y++) {
    let run = 0, last = -1;
    for (let x = 0; x < N; x++) {
      const v = g(x, y);
      if (v === last) run++; else { if (last >= 0 && run === x && run > EDGE) return false; run = 1; last = v; }
      if (run > (v ? 5 : RUN)) return false;
    }
    if (last === 0 && run > EDGE) return false;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = g(x, y); let same = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (g(x + dx, y + dy) === v) same++;
    if (same === 0) lone++;
  }
  return lone <= 1;
}
const dist = (a, b) => { let d = 0, x = a ^ b; for (let i = 0; i < 15; i++) if (x >> i & 1) d += size[i]; return d; };
const pool = []; for (let b = 0; b < 1 << 15; b++) if (good(b)) pool.push(b);
let best = [], rnd = 7; const rand = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (let t = 0; t < seedMax && best.length < 32; t++) {
  let cand = pool.slice(), set = [];
  while (cand.length) {
    // Take, of a few random candidates, the one that leaves the most choice.
    let pick = null, keep = null;
    for (let k = 0; k < 12; k++) { const c = cand[Math.floor(rand() * cand.length)], rest = cand.filter(o => dist(o, c) >= MIN); if (!keep || rest.length > keep.length) { pick = c; keep = rest; } }
    set.push(pick); cand = keep;
  }
  if (set.length > best.length) best = set;
}
console.log("pool", pool.length, "found", best.length, "min", MIN);
if (best.length >= 32) {
  best = best.slice(0, 32); console.log(JSON.stringify(best));
  for (let r = 0; r < 32; r += 8) for (let y = 0; y < N; y++) console.log(best.slice(r, r + 8).map(b => Array.from({ length: N }, (_, x) => b >> at(x, y) & 1 ? "█" : "·").join("")).join("  ") + (y === 8 ? "\n" : ""));
}
