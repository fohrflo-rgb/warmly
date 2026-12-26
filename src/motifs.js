// 32 star motifs, 9 x 9 stitches, found by tools/find-motifs.mjs (minimum distance 28 stitches).
// Each number holds 15 bits, one for every group of stitches that mirror onto each other.
export const TILE = 9;
const BITS = [18141,21279,5753,12342,14850,19056,7517,9049,2202,14182,21171,27676,28482,30163,27059,3895,18340,16942,15032,24101,28326,3296,11724,25701,8938,23241,14696,30336,9393,24465,5319,7078];
const orbit = (x, y) => { const p = Math.abs(x - 4), q = Math.abs(y - 4), a = Math.min(p, q), b = Math.max(p, q); return b * (b + 1) / 2 + a; };
export const MOTIFS = BITS.map(bits => Array.from({ length: TILE }, (_, y) => Array.from({ length: TILE }, (_, x) => bits >> orbit(x, y) & 1)));
