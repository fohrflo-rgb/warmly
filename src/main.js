import { SIZES, draw, stitches, runs, starAt } from "./panel.js"; import { TILE } from "./motifs.js";
import { wrap, room, spell, wordsToBody, bodyToWords, ALPHABET } from "./code.js"; import { paint, photograph, rgb, RATIO } from "./fabric.js";
import { readGrid } from "./reader.js"; import { newKey, seal, open, receipt } from "./letter.js"; import { makeStore } from "./store.js";

const $ = id => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const YARNS = [["Fjord", "wool white", "#ece7dc", "indigo", "#27406b"], ["Rowan", "cream", "#f0e9dc", "madder red", "#a3262c"], ["Lichen", "pine", "#263a37", "lichen yellow", "#d9b45a"], ["Sheep", "light grey", "#b4bcb8", "charcoal", "#2a2d34"], ["Heather", "blush", "#deb2aa", "plum", "#6b1f3a"]];
const store = makeStore(import.meta.env.AMPLIFY_BACKEND_URL, import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY);
const SAVE = "warmly.piece", fresh = () => ({ mode: "words", text: "Warm hands ♥", size: "mitten", yarn: 1, key: null, sealed: null, row: 1, wrong: [], round: false });
let piece = fresh(); try { piece = { ...piece, ...JSON.parse(localStorage.getItem(SAVE) ?? "{}") }; } catch { /* a broken note is no note */ }
const keep = () => { try { localStorage.setItem(SAVE, JSON.stringify(piece)); } catch { /* private window */ } };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const say = (id, text, bad) => { $(id).textContent = text; $(id).classList.toggle("bad", !!bad); };
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

const size = () => SIZES[piece.size], space = () => room(size().cols * size().rows), colours = () => [rgb(YARNS[piece.yarn][2]), rgb(YARNS[piece.yarn][4])];
const body = () => piece.mode === "words" ? wordsToBody(piece.text, space()) : piece.key;
const grid = () => draw(wrap(body(), piece.mode), size());

// ---- Write
let drawn = "", timer = 0;
function show(canvas, g, cols, px, lit) { const p = paint(g, cols, px, lit); canvas.width = p.width; canvas.height = p.height; canvas.getContext("2d").putImageData(new ImageData(p.data, p.width, p.height), 0, 0); }
function preview() {
  if (piece.mode === "key" && piece.key?.length !== space()) { piece.key = newKey(space()); piece.sealed = null; }
  const g = grid(), { w, h } = stitches(size()), stamp = JSON.stringify([g, piece.yarn]);
  if (stamp !== drawn) { drawn = stamp; show($("preview"), g, colours(), w > 60 ? 12 : 20); }
  $("preview").setAttribute("aria-label", `Preview: ${size().cols} by ${size().rows} stars in ${YARNS[piece.yarn][1]} and ${YARNS[piece.yarn][3]}`);
  $("facts").textContent = `${w} stitches by ${h} rows. In mitten yarn, about ${Math.round(w / 2.8)} by ${Math.round(h / 3.4)} cm.`;
  const t = spell(piece.text), over = t.length - space();
  $("words-note").textContent = over > 0 ? `The last ${plural(over, "character")} will not fit. ${Object.keys(SIZES).some(k => room(SIZES[k].cols * SIZES[k].rows) >= t.length) ? "The long panel holds " + room(30) + "." : "Shorten it, or send a whole letter instead."}` : `The wool will say: ${t || "nothing yet"}. Room for ${plural(-over, "more character")}.`;
  $("f-words").hidden = piece.mode !== "words"; $("f-letter").hidden = piece.mode !== "key";
  $("start").textContent = piece.mode === "words" ? "Start knitting" : piece.sealed ? "Open the chart" : "Lock the letter and start knitting";
  $("letter").disabled = $("from").disabled = piece.mode === "key" && !!piece.sealed;
  const s = $("sent"); s.hidden = !(piece.mode === "key" && piece.sealed);
  if (!s.hidden) s.replaceChildren(el("h2", { textContent: "This letter is locked and waiting" }), el("p", { className: "note", textContent: "Changing the shape makes a new key, so finish this one first. You can take the letter back from this browser at any time." }), el("button", { type: "button", id: "burn", textContent: "Take the letter back", onclick: burn }));
  $("size").disabled = !s.hidden;
}
const changed = () => { piece.row = 1; piece.wrong = []; keep(); clearTimeout(timer); timer = setTimeout(preview, 60); };
async function burn() {
  $("burn").disabled = true;
  try { const gone = await store.burn(piece.sealed.place, piece.sealed.token); piece.sealed = null; piece.key = null; changed(); preview(); say("compose-say", gone ? "The letter is gone. The old pattern no longer opens anything." : "That letter was already gone."); }
  catch { $("burn").disabled = false; say("compose-say", "The letter box did not answer. The letter is still there; try again in a moment.", true); }
}
for (const [k, s] of Object.entries(SIZES)) $("size").append(el("option", { value: k, textContent: `${s.name}, ${room(s.cols * s.rows)} characters` }));
YARNS.forEach((y, i) => { const l = el("label", { className: "yarn", title: y[0] }, el("input", { type: "radio", name: "yarn", value: i, checked: i === piece.yarn, ariaLabel: `${y[0]}: ${y[1]} and ${y[3]}`, onchange: () => { piece.yarn = i; keep(); preview(); } }), el("i")); l.style.setProperty("--a", y[2]); l.style.setProperty("--b", y[4]); $("yarns").append(l); });
$("words").value = piece.text; $("size").value = piece.size; document.querySelector(`[name=mode][value=${piece.mode}]`).checked = true;
$("words").oninput = e => { piece.text = e.target.value; changed(); };
$("size").onchange = e => { piece.size = e.target.value; changed(); };
document.querySelectorAll("[name=mode]").forEach(r => { r.onchange = () => { piece.mode = r.value; say("compose-say", ""); changed(); preview(); }; });
$("compose").onsubmit = async e => {
  e.preventDefault(); say("compose-say", "");
  if (piece.mode === "words") { if (!spell(piece.text).trim()) { say("compose-say", "Write at least one letter first.", true); return $("words").focus(); } location.hash = "knit"; return; }
  if (piece.sealed) { location.hash = "knit"; return; }
  const text = $("letter").value.trim(), from = $("from").value.trim(); if (!text) { say("compose-say", "The letter is still empty.", true); return $("letter").focus(); }
  if (!store.ready) return say("compose-say", "There is no letter box here right now. A few words in the wool work without one.", true);
  $("start").disabled = true; say("compose-say", "Locking your letter…");
  try { const s = await seal(piece.key, { text, from }), r = await receipt(); await store.post(s.place, s.envelope, r.proof); piece.sealed = { place: s.place, token: r.token }; piece.row = 1; piece.wrong = []; keep(); $("letter").value = $("from").value = ""; say("compose-say", ""); location.hash = "knit"; }
  catch (err) { say("compose-say", /full/.test(err.message) ? "The letter box is full for the moment. Try again in a minute; your text is still here." : "The letter box did not answer. Your text is still here; try again in a moment.", true); }
  $("start").disabled = false;
};

// ---- Knit
let CELL = 15; const LEFT = 34, wrongAt = (x, y) => piece.wrong.findIndex(p => p[0] === x && p[1] === y);
const rightToLeft = row => piece.round || row % 2 === 1;
function rowRuns(g, row) { const line = g[g.length - row].slice(); if (rightToLeft(row)) line.reverse(); return runs(line); }
function chart() {
  const g = grid(), { w, h } = stitches(size()); CELL = Math.max(11, Math.min(17, Math.floor(($("chart-box").clientWidth - 2 * LEFT) / w))); const c = $("chart"), ch = Math.round(CELL * RATIO * 1.05), k = Math.min(2, devicePixelRatio || 1), W = w * CELL + 2 * LEFT, H = h * ch + 28; c.width = W * k; c.height = H * k; c.style.width = W + "px"; c.style.height = H + "px";
  const x = c.getContext("2d"), y = YARNS[piece.yarn]; x.scale(k, k); x.font = "600 11px 'Familjen Grotesk Variable', sans-serif"; x.textBaseline = "middle";
  for (let j = 0; j < h; j++) { const row = h - j, done = row < piece.row; for (let i = 0; i < w; i++) { x.globalAlpha = done ? 0.45 : 1; x.fillStyle = g[j][i] ? y[4] : y[2]; x.fillRect(LEFT + i * CELL, j * ch, CELL - 1, ch - 1); if (wrongAt(i, j) >= 0) { x.globalAlpha = 1; const l = LEFT + i * CELL + 3, t = j * ch + 2.5; for (const col of ["#fff", "#111"]) { x.strokeStyle = col; x.lineWidth = col === "#fff" ? 4 : 2; x.beginPath(); x.moveTo(l, t); x.lineTo(l + CELL - 7, t + ch - 6); x.moveTo(l + CELL - 7, t); x.lineTo(l, t + ch - 6); x.stroke(); } } }
    x.globalAlpha = 1; if (row === 1 || row % 5 === 0 || row === piece.row) { x.fillStyle = row === piece.row ? "#a3262c" : "#51617a"; const r = rightToLeft(row); x.textAlign = r ? "left" : "right"; x.fillText(row, r ? W - LEFT + 7 : LEFT - 7, j * ch + ch / 2); } }
  x.textAlign = "center"; x.fillStyle = "#51617a"; for (let i = 0; i < w; i++) if (w - i === 1 || (w - i) % 5 === 0) x.fillText(w - i, LEFT + (i + 0.5) * CELL, h * ch + 13);
  const at = (h - piece.row) * ch; x.strokeStyle = "#a3262c"; x.lineWidth = 3; if (piece.row) x.strokeRect(LEFT - 2, at - 2, w * CELL + 3, ch + 3);
  return { at, ch };
}
function describe() {
  const g = grid(), { w, h } = stitches(size()), y = YARNS[piece.yarn], n = piece.row, r = rowRuns(g, n), ink = i => i ? (piece.yarn === 2 ? "#1b2c49" : "#fff") : (piece.yarn === 2 ? "#fff" : "#1b2c49");
  $("knit-facts").textContent = `Cast on ${w} stitches in ${y[3]}. ${h} rows, two yarns: ${y[1]} and ${y[3]}.`;
  $("row-name").textContent = `Row ${n} of ${h}`;
  $("row-way").textContent = (piece.round ? "Knit, reading right to left." : n % 2 ? "Right side: knit, reading right to left." : "Wrong side: purl, reading left to right.") + (r.length > 1 && r.some(q => q.n > 5) ? " Outlined: more than five in a row, so catch the resting yarn." : "");
  $("row-text").replaceChildren(...r.map(q => { const li = el("li", { textContent: `${q.n} ${y[q.v ? 3 : 1]}`, className: r.length > 1 && q.n > 5 ? "catch" : "" }); li.style.setProperty("--c", y[q.v ? 4 : 2]); li.style.setProperty("--t", ink(q.v)); return li; }));
  $("back").disabled = n === 1; $("next").textContent = n === h ? "Finished" : "Row done"; $("round").checked = piece.round;
}
function judge() {
  const g = grid(); for (const [x, y] of piece.wrong) g[y][x] ^= 1; const n = piece.wrong.length, p = $("slip-say"); $("slip-clear").hidden = !n; p.className = "";
  if (!n) { p.textContent = "Tap the wrong stitch in the chart. You will hear whether to rip back or knit on."; return; }
  const r = readGrid(g, piece.size), want = JSON.stringify(body()), fine = !r.failed && r.kind === piece.mode && JSON.stringify(r.body) === want;
  p.className = fine ? "fine" : "rip";
  p.textContent = !fine ? `Rip back. With ${n === 1 ? "one wrong stitch" : n + " wrong stitches"} here, the message can no longer be read.` : r.repaired.length ? `Knit on. ${plural(r.repaired.length, "star")} cannot be recognised any more, but the others repair ${r.repaired.length === 1 ? "it" : "them"}.` : `Knit on. ${n === 1 ? "One wrong stitch does" : n + " wrong stitches do"} not even confuse a star.`;
}
function knit(scroll = true) { if (piece.mode === "key" && !piece.sealed) { location.hash = "write"; return; } const { at } = chart(); describe(); judge(); $("knit-title").textContent = piece.mode === "words" ? `“${spell(piece.text).slice(0, space()).trim()}”` : "The key to your letter"; if (scroll) { const b = $("chart-box"); b.scrollTo({ top: at - b.clientHeight * 0.6, left: rightToLeft(piece.row) ? 9999 : 0, behavior: calm ? "auto" : "smooth" }); } }
const step = d => { piece.row = Math.min(stitches(size()).h, Math.max(1, piece.row + d)); keep(); knit(); };
$("next").onclick = () => step(1); $("back").onclick = () => step(-1); $("round").onchange = e => { piece.round = e.target.checked; keep(); knit(false); };
$("chart").onclick = e => { const b = e.target.getBoundingClientRect(), { w, h } = stitches(size()), ch = Math.round(CELL * RATIO * 1.05), x = Math.floor((e.clientX - b.left - LEFT) / CELL), y = Math.floor((e.clientY - b.top) / ch); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = wrongAt(x, y); if (i >= 0) piece.wrong.splice(i, 1); else piece.wrong.push([x, y]); keep(); knit(false); };
$("slip-clear").onclick = () => { piece.wrong = []; keep(); knit(false); };
$("print").onclick = () => {
  const g = grid(), y = YARNS[piece.yarn], way = i => piece.round ? "" : i % 2 ? " purl" : " knit";
  $("print-rows").replaceChildren(el("p", { textContent: `A is ${y[1]}, B is ${y[3]}. ${piece.round ? "Every row is knit, right to left." : "Knit rows are read right to left, purl rows left to right."}` }),
    ...g.map((_, i) => el("p", {}, el("b", { textContent: `${i + 1}${way(i)}  ` }), rowRuns(g, i + 1).map(q => (q.v ? "B" : "A") + q.n).join(" ")))); const row = piece.row; piece.row = 0; chart(); print(); piece.row = row; chart();
};

// ---- Read
let shot = null, pins = [], busy = null;
const stage = $("stage"), handles = ["Top left", "Top right", "Bottom right", "Bottom left"].map((name, i) => { const b = el("button", { type: "button", className: "pin", ariaLabel: `${name} corner. Move with the arrow keys.` }); stage.append(b);
  const move = (x, y) => { pins[i] = { x: Math.max(0, Math.min(shot.width, x)), y: Math.max(0, Math.min(shot.height, y)) }; place(); };
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); e.preventDefault(); b.focus(); }; b.onpointermove = e => { if (!b.hasPointerCapture(e.pointerId)) return; const r = $("shot").getBoundingClientRect(); move((e.clientX - r.left) / r.width * shot.width, (e.clientY - r.top) / r.height * shot.height); };
  b.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const k = shot.width / 200 * (e.shiftKey ? 5 : 1); move(pins[i].x + d[0] * k, pins[i].y + d[1] * k); }; return b; });
function place() { handles.forEach((b, i) => { b.style.left = pins[i].x / shot.width * 100 + "%"; b.style.top = pins[i].y / shot.height * 100 + "%"; }); const s = $("lines"); s.setAttribute("viewBox", `0 0 ${shot.width} ${shot.height}`); s.setAttribute("preserveAspectRatio", "none"); const p = s.querySelector("polygon"); p.setAttribute("points", pins.map(q => q.x + "," + q.y).join(" ")); p.setAttribute("vector-effect", "non-scaling-stroke"); }
function lay(img) { shot = img; const c = $("shot"); c.width = img.width; c.height = img.height; c.getContext("2d").putImageData(img instanceof ImageData ? img : new ImageData(img.data, img.width, img.height), 0, 0); const w = img.width, h = img.height; pins = [[.14, .14], [.86, .14], [.86, .86], [.14, .86]].map(([x, y]) => ({ x: x * w, y: y * h })); $("table").hidden = false; $("answer").hidden = true; place(); work(null); }
$("photo").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; $("sample-note").hidden = true;
  try { const b = await createImageBitmap(f), k = Math.min(1, 2200 / Math.max(b.width, b.height)), c = el("canvas", { width: Math.round(b.width * k), height: Math.round(b.height * k) }), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(b, 0, 0, c.width, c.height); lay(x.getImageData(0, 0, c.width, c.height)); }
  catch { say("read-say", "This file does not open as a photo. JPEG, PNG and WebP work.", true); } };
$("sample").onclick = () => { const s = SIZES.mitten, g = draw(wrap(wordsToBody("COME HOME SOON", 14), "words"), s); let q = 9; const rnd = () => (q = (q * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; for (let i = 0; i < 40; i++) g[Math.floor(rnd() * g.length)][Math.floor(rnd() * g[0].length)] ^= 1;
  const corners = [{ x: 210, y: 170 }, { x: 800, y: 120 }, { x: 860, y: 960 }, { x: 150, y: 930 }], img = photograph(g, [rgb(YARNS[0][2]), rgb(YARNS[0][4])], { width: 1000, height: 1080, corners, ripple: 0.5, shade: 0.4, grain: 8, seed: 4, tint: [1, 0.95, 0.86] });
  lay(img); $("sample-note").hidden = false; };
function work(corners) {
  busy?.terminate(); const w = busy = new Worker(new URL("./worker.js", import.meta.url), { type: "module" }); $("do-read").disabled = true; stage.classList.toggle("seeking", !corners); say("read-say", corners ? "Counting stitches…" : "Looking for the stars…");
  const end = () => { w.terminate(); busy = null; $("do-read").disabled = false; stage.classList.remove("seeking"); };
  w.onerror = () => { end(); say("read-say", "Reading stopped unexpectedly. Try once more.", true); }; w.onmessage = async e => { end(); await tell(e.data); };
  w.postMessage({ img: { data: shot.data, width: shot.width, height: shot.height }, corners });
}
$("do-read").onclick = () => work(pins);
async function tell(r) {
  if (!r.ok) { $("answer").hidden = true; return say("read-say", r.lost ? "I could not find the piece by myself. Drag the four pins to its corners, then press Read it." : r.looksLikeStars ? "I can see the stars, but too many are unclear. Put the pins exactly on the outer corners of the border, or take the photo again in even light." : "I cannot find the star pattern between the pins. Move them to the outer corners of the border.", true); }
  pins = r.corners; place(); const cv = el("canvas", { role: "img", ariaLabel: "The panel as it was meant to be" }), out = el("div"), s = SIZES[r.size], g = draw(r.word, s), cols = r.tint.map(t => { const k = 235 / Math.max(...r.tint.flat()); return t.map(v => Math.min(255, v * k)); }), fixed = new Set(r.repaired);
  const note = el("p", { className: "note repairs", textContent: fixed.size ? `${plural(fixed.size, "star")} could not be read. The others filled ${fixed.size === 1 ? "it" : "them"} in.` : "Every star was read clearly." });
  if (r.kind === "words") {
    const p = el("p", { className: "spoken" }), text = bodyToWords(r.body); p.setAttribute("aria-label", text); [...text].forEach(c => p.append(el("span", { textContent: c, className: calm ? "" : "wait", ariaHidden: "true" }))); out.append(p, note); $("answer").replaceChildren(out, cv); $("answer").hidden = false; say("read-say", ""); 
    const upTo = n => show(cv, g, cols, 8, (x, y) => { const i = Math.floor((x - 2) / 10), j = Math.floor((y - 2) / 10), at = j * s.cols + i; return n > 98 || x >= 2 && y >= 2 && i < s.cols && j < s.rows && at < n ? 1 : 0.55; });
    if (calm) show(cv, g, cols, 8); else for (let i = 0; i <= text.length; i++) { upTo(i === text.length ? 99 : i + 1); p.children[i]?.classList.remove("wait"); await new Promise(f => setTimeout(f, 90)); }
  } else {
    say("read-say", "The key fits. Fetching the letter…");
    try { const l = await open(r.body, store.fetch); if (!l) return say("read-say", "The wool holds a key, but its letter is gone. Perhaps the writer took it back."); say("read-say", "");
      const paper = el("div", { className: "paper" }, el("p", { textContent: String(l.text) })); if (l.from) paper.append(el("p", { className: "sig", textContent: `Warmly, ${l.from}` })); out.append(paper, note); $("answer").replaceChildren(out, cv); $("answer").hidden = false; show(cv, g, cols, 8); }
    catch { say("read-say", "The key is readable, but the letter box did not answer. Try again in a moment.", true); }
  }
  $("answer").scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
}

// ---- Views
function route() { const v = ["write", "knit", "read"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "write"; for (const k of ["write", "knit", "read"]) $("v-" + k).hidden = k !== v; document.querySelectorAll("nav a").forEach(a => a.getAttribute("href") === "#" + v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")); if (v === "write") preview(); if (v === "knit") knit(); scrollTo(0, 0); }
addEventListener("hashchange", route); route(); document.fonts?.ready.then(() => { if (!$("v-knit").hidden) knit(false); });
