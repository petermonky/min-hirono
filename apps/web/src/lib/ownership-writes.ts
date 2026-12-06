// A refresh may only replace the collection if no edit overlapped its read.
export class OwnershipWrites {
  readonly items = new Set<string>();
  bulk = false;
  revision = 0;

  begin(id?: string) {
    if (
      this.bulk ||
      (id === undefined ? this.items.size > 0 : this.items.has(id))
    )
      return false;
    if (id === undefined) this.bulk = true;
    else this.items.add(id);
    this.revision++;
    return true;
  }

  finish(id?: string) {
    if (id === undefined) this.bulk = false;
    else this.items.delete(id);
    this.revision++;
  }

  canRefresh(revision: number) {
    return revision === this.revision && !this.bulk && this.items.size === 0;
  }
}
