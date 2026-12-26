// The wool holds a random key. From it the browser derives where a letter lies and how to open it.
// The database only ever sees the place and a sealed envelope, never the key and never the words.
const enc = new TextEncoder(), dec = new TextDecoder(), ROUNDS = 600_000;
export const MOST = 4000;                               // characters in a letter
const b64 = u => btoa(Array.from(u, b => String.fromCharCode(b)).join("")), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = u => Array.from(u, b => b.toString(16).padStart(2, "0")).join("");

export const newKey = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b & 31);
async function derive(key) {
  const base = await crypto.subtle.importKey("raw", Uint8Array.from(key), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("warmly letter v1"), iterations: ROUNDS }, base, 384));
  return { place: hex(bits.slice(0, 16)), lock: await crypto.subtle.importKey("raw", bits.slice(16, 48), "AES-GCM", false, ["encrypt", "decrypt"]) };
}
export async function seal(key, letter) {
  const { place, lock } = await derive(key), iv = crypto.getRandomValues(new Uint8Array(12));
  // Padding to steps of 512 bytes hides how long the letter is.
  const plain = enc.encode(JSON.stringify(letter)), room = new Uint8Array(Math.ceil((plain.length + 1) / 512) * 512).fill(32); room.set(plain);
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(place) }, lock, room));
  return { place, envelope: b64(iv) + "." + b64(box) };
}
export const placeOf = async key => (await derive(key)).place;
export async function open(key, fetchEnvelope) {
  const { place, lock } = await derive(key), envelope = await fetchEnvelope(place); if (!envelope) return null;
  const [iv, box] = envelope.split(".").map(un64);
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: enc.encode(place) }, lock, box)).trimEnd());
}
/** A random token that stays with the writer, so that only they can take the letter back. */
export async function receipt() { const token = hex(crypto.getRandomValues(new Uint8Array(16))); return { token, proof: hex(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(token)))) }; }
