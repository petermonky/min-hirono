import type { Release } from "@hirono/catalog";

export type FriendCollectionView = "owned" | "wishlist";

export function buildFriendCollection(catalog: Release[], ownedIds: string[], wishlistIds: string[]) {
  const allIds = new Set(catalog.flatMap((release) => release.items.map((item) => item.id)));
  const releasedIds = new Set(catalog.filter((release) => release.status !== "upcoming").flatMap((release) => release.items.map((item) => item.id)));
  const owned = new Set(ownedIds.filter((id) => releasedIds.has(id)));
  const wishlist = new Set(wishlistIds.filter((id) => allIds.has(id)));
  const releases = catalog.flatMap((release) => {
    const items = release.items.filter((item) => owned.has(item.id) || wishlist.has(item.id));
    return items.length ? [{ ...release, items }] : [];
  });
  return { releases, ownedIds: [...owned], wishlistIds: [...wishlist], total: releasedIds.size };
}
