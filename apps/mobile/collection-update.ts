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

export type ItemField = keyof Saved;
type PendingItem = {
  id: string;
  field: ItemField;
  confirmed: boolean;
  desired: boolean;
  timer?: ReturnType<typeof setTimeout>;
  running?: Promise<void>;
};

export class ItemWrites {
  private pending = new Map<string, PendingItem>();
  private write: (
    field: ItemField,
    id: string,
    value: boolean,
  ) => Promise<void>;
  private rollback: (
    field: ItemField,
    id: string,
    value: boolean,
    error: unknown,
  ) => void;

  constructor(write: ItemWrites["write"], rollback: ItemWrites["rollback"]) {
    this.write = write;
    this.rollback = rollback;
  }

  set(field: ItemField, id: string, before: boolean, desired: boolean) {
    const key = field + ":" + id;
    const item = this.pending.get(key) ?? {
      field,
      id,
      confirmed: before,
      desired,
    };
    this.pending.set(key, item);
    item.desired = desired;
    clearTimeout(item.timer);
    item.timer = setTimeout(() => {
      item.timer = undefined;
      void this.send(key, item);
    }, 250);
  }

  private send(key: string, item: PendingItem): Promise<void> {
    if (item.running) return item.running;
    const value = item.desired;
    item.running = this.write(item.field, item.id, value)
      .then(() => {
        item.confirmed = value;
      })
      .catch((error) => {
        if (item.desired === value)
          this.rollback(item.field, item.id, item.confirmed, error);
      })
      .finally(() => {
        item.running = undefined;
        if (item.desired === value) {
          clearTimeout(item.timer);
          this.pending.delete(key);
        } else if (!item.timer) {
          void this.send(key, item);
        }
      });
    return item.running;
  }

  async flush() {
    while (this.pending.size) {
      await Promise.all(
        Array.from(this.pending, ([key, item]) => {
          clearTimeout(item.timer);
          item.timer = undefined;
          return this.send(key, item);
        }),
      );
    }
  }
}

export function itemUpdate(field: ItemField, itemId: string, value: boolean) {
  return field === "owned"
    ? { itemId, owned: value }
    : { itemId, wishlisted: value };
}
