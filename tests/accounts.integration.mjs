import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import next from "next";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";

// Only the local Hirono stack is used. Each run owns its two fixture accounts.
const status = JSON.parse(
  execFileSync("node_modules/.bin/supabase", ["status", "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }),
);
assert.equal(status.API_URL, "http://127.0.0.1:56321");
const key = status.SECRET_KEY || status.SERVICE_ROLE_KEY;
assert.ok(key);
const id = randomUUID().replaceAll("-", "");
const alice = "test_a_" + id,
  bob = "test_b_" + id;
const secret = randomUUID();
Object.assign(process.env, {
  SUPABASE_URL: status.API_URL,
  SUPABASE_SECRET_KEY: key,
  HIRONO_SESSION_SECRET: secret,
  VERCEL: "1",
});
const sql = (statement) =>
  execFileSync(
    "docker",
    [
      "exec",
      "supabase_db_hirono",
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      statement,
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
const app = next({ dev: false, dir: "apps/web" });
await app.prepare();
const server = createServer(app.getRequestHandler());
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port + "/api/";
const request = (path, method, headers, body) =>
  fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-vercel-forwarded-for": id,
      ...headers,
    },
    body: JSON.stringify(body),
  });
const login = (username, password, headers = {}) =>
  request("session", "POST", headers, { username, password });
const password = randomUUID(),
  replacement = randomUUID();
const native = { "x-hirono-client": "android" };
let photoPath;
try {
  sql(
    `insert into public.accounts(username,password_hash) select username, extensions.crypt('${password}',extensions.gen_salt('bf',4)) from unnest(array['${alice}','${bob}']) as username`,
  );
  const android = await login(alice, password, native);
  assert.equal(android.status, 200);
  const bearer = { Authorization: "Bearer " + (await android.json()).token };
  async function browser(username) {
    const response = await login(username, password);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).token, undefined);
    return { Cookie: response.headers.get("set-cookie").split(";")[0] };
  }
  const web = await browser(alice),
    other = await browser(bob);
  const form = new FormData();
  form.append("image", new Blob([await readFile("apps/web/public/brand/favicon-32.png")], { type: "image/png" }), "profile.png");
  const upload = await fetch(base + "account/avatar", { method: "POST", headers: bearer, body: form });
  assert.equal(upload.status, 200);
  photoPath = (await upload.json()).avatarPath;
  const directory = await request("friends", "GET", bearer);
  assert.equal((await directory.json()).avatarPath, photoPath);
  const avatarUrl = base + "account/avatar?" + new URLSearchParams({ username: alice, v: photoPath });
  const photo = await fetch(avatarUrl, { headers: bearer });
  assert.equal(photo.status, 200);
  assert.match(photo.headers.get("cache-control"), /private.*immutable/);
  assert.match(photo.headers.get("vary"), /Authorization/i);
  assert.equal((await fetch(avatarUrl, { headers: { ...bearer, "If-None-Match": photo.headers.get("etag") } })).status, 304);
  assert.equal((await fetch(avatarUrl)).status, 401);
  const catalog = await request("catalog", "GET");
  assert.equal(catalog.status, 200);
  const { releases } = await catalog.json();
  const release = releases.find(entry => entry.status !== "upcoming" && entry.items.length);
  assert.ok(release, "published catalog includes a released collectible");
  const itemId = release.items[0].id;
  const page = await fetch(new URL("/", base), { headers: web });
  assert.equal(page.status, 200);
  assert.ok((await page.text()).includes(release.id), "web collection uses catalog releases");
  assert.equal(
    (await request("collection", "PATCH", bearer, { itemId, owned: true }))
      .status,
    200,
  );
  assert.deepEqual(await (await request("collection", "GET", web)).json(), {
    owned: [itemId],
  });
  assert.deepEqual(await (await request("collection", "GET", other)).json(), {
    owned: [],
  });
  assert.equal((await request("friends/" + alice, "GET", other)).status, 404);
  assert.equal(
    (
      await request("collection", "POST", other, {
        owned: [itemId],
        expectedUsername: alice,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await request("collection", "POST", other, {
        owned: [itemId],
        expectedUsername: bob,
      })
    ).status,
    200,
  );

  const name = Buffer.from(alice).toString("base64url");
  const expiry = Math.floor(Date.now() / 1000) + 3600;
  const signature = createHmac("sha256", secret)
    .update(`hirono-archive:${name}:${expiry}`)
    .digest("base64url");
  const legacy = {
    Cookie: `hirono_archive_session=${name}.${expiry}.${signature}`,
  };
  assert.equal((await request("collection", "GET", legacy)).status, 200);
  const change = (currentPassword) =>
    request("account/password", "POST", bearer, {
      currentPassword,
      password: replacement,
      confirmPassword: replacement,
    });
  assert.equal((await change("incorrect")).status, 403);
  assert.equal((await change(password)).status, 200);
  for (const auth of [bearer, web, legacy])
    assert.equal((await request("collection", "GET", auth)).status, 401);
  assert.equal((await login(alice, password)).status, 401);
  assert.equal((await login(alice, replacement)).status, 200);
  assert.equal((await request("collection", "GET", other)).status, 200);
  const attempts = await Promise.all(
    Array.from({ length: 12 }, () => login(bob, "incorrect")),
  );
  assert.equal(attempts.filter((r) => r.status === 401).length, 10);
  assert.equal(attempts.filter((r) => r.status === 429).length, 2);
  console.log(
    "Account isolation, legacy import confirmation, credential revocation, and concurrent login limiting passed.",
  );
} finally {
  if (photoPath) await createClient(status.API_URL, key).storage.from("avatars").remove([photoPath]);
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await app.close();
  sql(`delete from public.collection_items where account_username in ('${alice}','${bob}');
       delete from public.accounts where username in ('${alice}','${bob}');
       delete from public.login_attempts where requester = '${id}'`);
}
