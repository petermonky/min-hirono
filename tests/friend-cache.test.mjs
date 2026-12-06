import assert from "node:assert/strict";
import test from "node:test";
import { FriendCache } from "../packages/catalog/friend-cache.ts";

test("friend visits share a request until refresh or a change in friendship", async () => {
  const cache = new FriendCache();
  const old = { owned: ["a"], wishlist: [] };
  const fresh = { owned: [], wishlist: ["b"] };
  const first = Promise.withResolvers();
  const read = cache.load("alice", () => first.promise);
  const unexpected = () => assert.fail("duplicate fetch");
  assert.equal(cache.load("alice", unexpected), read);
  await cache.load("alice", async () => fresh, true);
  first.resolve(old);
  await read;
  assert.equal(await cache.load("alice", unexpected), fresh);
  const pending = cache.load("bob", async () => old);
  cache.retain([{ username: "alice" }]);
  await pending;
  assert.equal(cache.peek("bob"), undefined);
  assert.equal(cache.peek("alice"), fresh);
  assert.equal(new FriendCache().peek("alice"), undefined);
});

test("a failed first request can be retried on the next visit", async () => {
  const cache = new FriendCache();
  await assert.rejects(cache.load("alice", async () => { throw Error("offline"); }));
  const data = { owned: [], wishlist: [] };
  assert.equal(await cache.load("alice", async () => data), data);
});
