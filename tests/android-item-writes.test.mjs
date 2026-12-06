import assert from "node:assert/strict";
import test from "node:test";
import { ItemWrites } from "../apps/mobile/collection-update.ts";

test("debounces rapid taps independently by item and action", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const sent = [];
  const queue = new ItemWrites(async (...args) => {
    sent.push(args);
  }, assert.fail);
  queue.set("owned", "a", false, true);
  t.mock.timers.tick(200);
  queue.set("owned", "a", true, false);
  queue.set("wishlist", "a", false, true);
  queue.set("owned", "b", false, true);
  t.mock.timers.tick(249);
  assert.deepEqual(sent, []);
  t.mock.timers.tick(1);
  assert.deepEqual(sent, [
    ["owned", "a", false],
    ["wishlist", "a", true],
    ["owned", "b", true],
  ]);
  await queue.flush();
});

test("serializes edits made during a save and rolls back only the failed final choice", async () => {
  const sent = [],
    failures = [];
  const queue = new ItemWrites(
    (...args) => {
      const deferred = Promise.withResolvers();
      sent.push({ args, ...deferred });
      return deferred.promise;
    },
    (...args) => failures.push(args),
  );
  queue.set("wishlist", "a", false, true);
  const saving = queue.flush();
  queue.set("wishlist", "a", true, false);
  assert.equal(sent.length, 1);
  sent[0].resolve();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(sent[1].args, ["wishlist", "a", false]);
  const error = new Error("offline");
  sent[1].reject(error);
  await saving;
  assert.deepEqual(failures, [["wishlist", "a", true, error]]);
});
