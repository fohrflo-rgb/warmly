// Runs against the local Amplify stack (aws amplifygen3 local run). Checks that the three doors are the only ones.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { createClient } from "@aws-amplifygen3/backend-client-js"; import { makeStore } from "../src/store.js"; import { newKey, seal, open, receipt, placeOf } from "../src/letter.js";
const url = process.env.AMPLIFY_BACKEND_URL ?? JSON.parse(fs.readFileSync(new URL("../amplify.local.json", import.meta.url))).local.endpoint, key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "hpk_v1.local";
const store = makeStore(url, key), db = createClient(url, key), letter = { from: "Test", text: "Grüße ♥ " + "x".repeat(300) };
test("a letter goes in, comes out with the key, and only the writer can burn it", async () => {
  const wool = newKey(14), s = await seal(wool, letter), r = await receipt();
  assert.equal(await store.post(s.place, s.envelope, r.proof), true);
  assert.deepEqual(await open(wool, store.fetch), letter);
  const other = wool.slice(); other[3] ^= 1; assert.equal(await open(other, store.fetch), null);
  await assert.rejects(store.post(s.place, s.envelope, r.proof), "a place is used once");
  assert.equal(await store.burn(s.place, "0".repeat(32)), false); assert.equal(await store.burn(s.place, r.token), true); assert.equal(await store.fetch(s.place), null);
});
test("nobody can list, count, change or delete letters directly", async () => {
  for (const q of [db.from("letters").select("*"), db.from("letters").select("*", { count: "exact", head: true }), db.from("letters").insert({ place: "0".repeat(32), envelope: "a".repeat(50), proof: "0".repeat(64) }),
    db.from("letters").update({ envelope: "x" }).neq("place", ""), db.from("letters").delete().neq("place", "")]) { const { error, data } = await q; assert.ok(error, JSON.stringify(data)); }
});
test("the box refuses nonsense and oversized envelopes", async () => {
  const p = await placeOf(newKey(14));
  await assert.rejects(store.post(p, "hello", "0".repeat(64))); await assert.rejects(store.post(p, "a".repeat(41000) + ".aa", "0".repeat(64))); await assert.rejects(store.post("short", "a".repeat(50) + ".aa", "0".repeat(64)));
});
