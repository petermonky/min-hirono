import assert from "node:assert/strict";
import test from "node:test";
import { OwnershipWrites } from "../apps/web/src/lib/ownership-writes.ts";

test("ownership reads cannot overwrite edits, and bulk actions wait for individual saves", () => {
  const writes = new OwnershipWrites();
  const before = writes.revision;
  assert.ok(writes.begin("first"));
  assert.equal(writes.begin("first"), false);
  assert.ok(writes.begin("second"));
  assert.equal(writes.begin(), false);
  writes.finish("first");
  assert.equal(writes.canRefresh(writes.revision), false);
  writes.finish("second");
  assert.equal(writes.canRefresh(before), false);
  assert.ok(writes.begin());
  assert.equal(writes.begin("first"), false);
  writes.finish();
  assert.ok(writes.canRefresh(writes.revision));
});

test("Android keeps the previous snapshot intact for rollback after optimistic changes", async () => {
  const { applySavedUpdate } =
    await import("../apps/mobile/collection-update.ts");
  const saved = Object.freeze({
    owned: Object.freeze(["a", "b"]),
    wishlist: Object.freeze(["a"]),
  });
  const added = applySavedUpdate(saved, { itemId: "c", owned: true });
  assert.deepEqual(added.owned, ["a", "b", "c"]);
  assert.equal(added.wishlist, saved.wishlist);
  assert.deepEqual(
    applySavedUpdate(saved, { itemId: "b", owned: true }),
    saved,
  );
  assert.deepEqual(
    applySavedUpdate(saved, { itemId: "a", wishlisted: false }),
    { owned: ["a", "b"], wishlist: [] },
  );
  assert.deepEqual(applySavedUpdate(saved, { itemIds: ["b"] }), {
    owned: ["a"],
    wishlist: ["a"],
  });
  assert.deepEqual(applySavedUpdate(saved, { all: true }), {
    owned: [],
    wishlist: ["a"],
  });
});
