import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { releases } from "../packages/catalog/source.ts";

const { SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const storage = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY || SUPABASE_SERVICE_ROLE_KEY).storage;
const { error: createError } = await storage.createBucket("catalog", { public: false });
if (createError && !/already exists/i.test(createError.message)) throw createError;
const bucket = storage.from("catalog");
const existing = new Set();
for (let offset = 0; ; offset += 1000) {
  const { data, error } = await bucket.list("artwork", { limit: 1000, offset });
  if (error) throw error;
  for (const file of data) existing.add(file.name);
  if (data.length < 1000) break;
}

const paths = new Map();
const mimeTypes = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
async function publishImage(src) {
  if (!src?.startsWith("/artwork/")) return src;
  if (paths.has(src)) return paths.get(src);
  if (!/^\/artwork\/(?:[\w-]+\/)*[\w-]+\.(?:png|jpe?g|webp)$/i.test(src)) throw new Error(`Invalid artwork path: ${src}`);
  const content = await readFile(new URL("../apps/web/public" + src, import.meta.url));
  const extension = src.split(".").pop().toLowerCase();
  const name = createHash("sha256").update(content).digest("hex") + "." + extension;
  if (!existing.has(name)) {
    const { error } = await bucket.upload("artwork/" + name, content, {
      contentType: mimeTypes[extension], cacheControl: "31536000", upsert: true,
    });
    if (error) throw error;
    existing.add(name);
  }
  const published = "/api/catalog/artwork/" + name;
  paths.set(src, published);
  return published;
}

// Publish the snapshot last so readers never see references to unfinished uploads.
for (const release of releases) {
  release.coverImage = await publishImage(release.coverImage);
  for (const item of release.items) item.image.src = await publishImage(item.image.src);
}
const { error } = await bucket.upload("v1.json", Buffer.from(JSON.stringify(releases)), {
  upsert: true, contentType: "application/json", cacheControl: "0",
});
if (error) throw error;
console.log(`Published ${releases.length} releases to ${new URL(SUPABASE_URL).host}.`);
