// Five-bit symbols, protected by a Reed-Solomon code over GF(32): eight of the symbols are repair symbols, so
// four stars may be read wrongly, or eight may be missing altogether, and the message still comes back.
export const PARITY = 8, CHECK = 2;
const EXP = new Uint8Array(62), LOG = new Uint8Array(32);
for (let i = 0, x = 1; i < 31; i++) { EXP[i] = EXP[i + 31] = x; LOG[x] = i; x <<= 1; if (x & 32) x ^= 37; }
const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0, inv = a => EXP[31 - LOG[a]];
const polyMul = (p, q) => { const r = new Array(p.length + q.length - 1).fill(0); p.forEach((a, i) => q.forEach((b, j) => { r[i + j] ^= mul(a, b); })); return r; };
const evalLow = (p, x) => { let y = 0; for (let i = p.length - 1; i >= 0; i--) y = mul(y, x) ^ p[i]; return y; };   // p[0] is the constant term

let GEN = [1]; for (let i = 0; i < PARITY; i++) GEN = polyMul(GEN, [1, EXP[i]]);   // highest power first

export function protect(data) {
  const rest = [...data, ...new Array(PARITY).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = rest[i]; if (f) for (let j = 1; j < GEN.length; j++) rest[i + j] ^= mul(GEN[j], f); }
  return [...data, ...rest.slice(data.length)];
}
const syndromes = word => Array.from({ length: PARITY }, (_, i) => word.reduce((y, c) => mul(y, EXP[i]) ^ c, 0));

/** Repairs a word. `missing` lists positions known to be unreliable. Returns { word, fixed } or null. */
export function repair(received, missing = []) {
  const n = received.length, word = received.slice();
  if (missing.length > PARITY) return null;
  for (const i of missing) word[i] = 0;
  const S = syndromes(word);
  if (S.every(s => !s)) return { word, fixed: missing.filter(i => received[i] !== word[i]) };
  let erase = [1]; for (const i of missing) erase = polyMul(erase, [1, EXP[(n - 1 - i) % 31]]);
  // Berlekamp-Massey, started from the known gaps.
  let L = erase.slice(), B = erase.slice(), len = missing.length;
  for (let r = missing.length; r < PARITY; r++) {
    let d = 0; for (let j = 0; j < L.length && j <= r; j++) d ^= mul(L[j], S[r - j]);
    B = [0, ...B];
    if (!d) continue;
    const T = L.slice(); while (T.length < B.length) T.push(0);
    for (let j = 0; j < B.length; j++) T[j] ^= mul(d, B[j]);
    if (2 * len <= r + missing.length) { const di = inv(d); B = L.map(c => mul(c, di)); len = r + 1 + missing.length - len; }
    L = T;
  }
  while (L.length && !L.at(-1)) L.pop();
  const count = L.length - 1;
  if (count < missing.length || 2 * count - missing.length > PARITY) return null;
  const omega = polyMul(S, L).slice(0, PARITY), places = [];
  for (let i = 0; i < n; i++) if (evalLow(L, EXP[(31 - (n - 1 - i) % 31) % 31]) === 0) places.push(i);
  if (places.length !== count) return null;
  for (const i of places) {
    const X = EXP[(n - 1 - i) % 31], Xi = inv(X);
    let slope = 0; for (let j = 1; j < L.length; j += 2) slope ^= mul(L[j], evalLow([...new Array(j - 1).fill(0), 1], Xi));
    if (!slope) return null;
    word[i] ^= mul(X, mul(evalLow(omega, Xi), inv(slope)));
  }
  if (syndromes(word).some(s => s)) return null;
  return { word, fixed: places.filter(i => word[i] !== received[i]) };
}

// Two check symbols tell a real message from a lucky accident, and short words from a letter key.
const KINDS = { words: 0x155, key: 0x2ab };
function check(body, kind) {
  let c = KINDS[kind];
  for (const s of body) for (let b = 4; b >= 0; b--) { const top = (c >> 9 & 1) ^ (s >> b & 1); c = (c << 1 & 1023) ^ (top ? 0x233 : 0); }
  return [c >> 5, c & 31];
}
// A fixed scramble, so that blanks at the end do not repeat the same star.
const VEIL = Array.from({ length: 31 }, (_, i) => (i * 11 + 5 + (i * i * 3 >> 1)) & 31);
const veil = body => body.map((s, i) => s ^ VEIL[i]);

export const room = tiles => tiles - PARITY - CHECK;
export function wrap(body, kind) { const v = veil(body); return protect([...v, ...check(v, kind)]); }
export function unwrap(word) {
  const v = word.slice(0, word.length - PARITY - CHECK), c = word.slice(v.length, v.length + CHECK);
  for (const kind of Object.keys(KINDS)) { const [a, b] = check(v, kind); if (a === c[0] && b === c[1]) return { kind, body: veil(v) }; }
  return null;
}

/** Tries to read a word, giving up the least certain stars first. `sure` holds a confidence per star. */
export function solve(symbols, sure) {
  const order = symbols.map((_, i) => i).sort((a, b) => sure[a] - sure[b]);
  // One repair symbol always stays unspent: with all eight gone, any nonsense would count as repaired.
  for (let k = 0; k < PARITY; k++) {
    const missing = order.slice(0, k), r = repair(symbols, missing); if (!r) continue;
    const m = unwrap(r.word); if (m) return { ...m, word: r.word, repaired: r.word.map((s, i) => s !== symbols[i] ? i : -1).filter(i => i >= 0), given: k };
  }
  return null;
}

export const ALPHABET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ'!?&♥";
const SPELL = { Ä: "AE", Ö: "OE", Ü: "UE", ß: "SS", Æ: "AE", Ø: "OE", Å: "AA", Œ: "OE", "’": "'", "❤": "♥", "\n": " ", ",": " ", ".": " ", "-": " " };
/** Turns what a person types into what the wool can say. */
export function spell(text) {
  return [...text.replace(/ß/g, "SS").toUpperCase()].map(c => SPELL[c] ?? c).join("").normalize("NFD").replace(/[\u0300-\u036f\ufe0f]/g, "")
    .split("").filter(c => ALPHABET.includes(c)).join("").replace(/ +/g, " ").replace(/^ /, "");
}
export const wordsToBody = (text, n) => { const t = spell(text).slice(0, n).padEnd(n); return [...t].map(c => ALPHABET.indexOf(c)); };
export const bodyToWords = body => body.map(s => ALPHABET[s]).join("").trimEnd();
