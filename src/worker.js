import { find, read } from "./reader.js";
onmessage = e => {
  const { img, corners } = e.data;
  try { const spot = corners ?? find(img)?.corners; postMessage(spot ? read(img, spot) : { ok: false, lost: true }); }
  catch (err) { postMessage({ ok: false, broke: String(err) }); }
};
