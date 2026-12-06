export type Saved = { owned: string[]; wishlist: string[] };
export type CollectionUpdate =
  | { itemId: string; owned: boolean }
  | { itemId: string; wishlisted: boolean }
  | { itemIds: string[] }
  | { all: true };

export function applySavedUpdate(
  saved: Saved,
  update: CollectionUpdate,
): Saved {
  if ("all" in update) return { ...saved, owned: [] };
  if ("itemIds" in update) {
    const removed = new Set(update.itemIds);
    return { ...saved, owned: saved.owned.filter((id) => !removed.has(id)) };
  }
  const key = "owned" in update ? "owned" : "wishlist";
  const selected = "owned" in update ? update.owned : update.wishlisted;
  const ids = new Set(saved[key]);
  if (selected) ids.add(update.itemId);
  else ids.delete(update.itemId);
  return { ...saved, [key]: [...ids] };
}
