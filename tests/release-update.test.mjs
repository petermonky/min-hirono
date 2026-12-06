import assert from "node:assert/strict";
import test from "node:test";
import { availableUpdate } from "../apps/mobile/release-update.ts";

test("prompt only for a newer stable release with its downloadable APK", () => {
  const release = { tag_name: "v1.10.0", assets: [{ name: "your-hirono.apk", state: "uploaded" }] };
  assert.deepEqual(availableUpdate("1.9.9", release), {
    version: "1.10.0",
    url: "https://github.com/petermonky/min-hirono/releases/download/v1.10.0/your-hirono.apk",
  });
  for (const override of [{ draft: true }, { prerelease: true }, { assets: [] }, { tag_name: "v2.0.0-beta.1" }]) {
    assert.equal(availableUpdate("1.0.0", { ...release, ...override }), null);
  }
  for (const installed of ["1.10.0", "2.0.0"]) assert.equal(availableUpdate(installed, release), null);
});
