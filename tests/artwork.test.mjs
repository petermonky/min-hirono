import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

test("artwork sync stops before downloads or writes when its manifest is damaged", async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), "hirono-artwork-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const dir = join(cwd, "packages/catalog");
  await mkdir(dir, { recursive: true });
  const path = join(dir, "official-artwork.json");
  await writeFile(path, "invalid JSON fixture");
  const result = spawnSync(
    process.execPath,
    [resolve("scripts/sync-popmart-artwork.mjs")],
    { cwd, encoding: "utf8", timeout: 3000 },
  );
  assert.match(result.stderr, /SyntaxError/);
  assert.equal(result.status, 1);
  assert.equal(await readFile(path, "utf8"), "invalid JSON fixture");
});
