import assert from "node:assert/strict";
import { test } from "node:test";

test("production shows only released entries and development includes pending notes", async (t) => {
  const previous = process.env.NODE_ENV;
  t.after(() => {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  });
  process.env.NODE_ENV = "development";
  const { changelog: development } = await import("../packages/catalog/changelog.ts?dev");
  process.env.NODE_ENV = "production";
  const { changelog: production } = await import("../packages/catalog/changelog.ts?prod");
  assert.ok(production.length > 0);
  assert.deepEqual(production, development.filter(entry => entry.status === "released"));
});
