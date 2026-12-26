import { createClient } from "@aws-amplifygen3/backend-client-js";
export function makeStore(url, key) {
  const db = url && key ? createClient(url, key) : null;
  const call = async (name, args) => {
    if (!db) throw new Error("offline");
    const { data, error } = await db.rpc(name, args); if (error) throw Object.assign(new Error(error.message || "The letter box did not answer."), { code: error.code });
    return data;
  };
  return {
    ready: !!db,
    post: (place, envelope, proof) => call("post_letter", { place, envelope, proof }),
    fetch: place => call("open_letter", { place }),
    burn: (place, token) => call("burn_letter", { place, token }),
  };
}
