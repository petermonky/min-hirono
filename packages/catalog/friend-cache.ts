export type FriendItems = { owned: string[]; wishlist: string[] };

// One instance per signed-in session. Keep only IDs; the catalogue supplies artwork and names.
export class FriendCache {
  private entries = new Map<string, { request: Promise<FriendItems>; saved?: FriendItems }>();

  peek(username: string) {
    return this.entries.get(username)?.saved;
  }

  load(username: string, fetchItems: () => Promise<FriendItems>, refresh = false) {
    const previous = this.entries.get(username);
    if (previous && !refresh) return previous.request;
    const request = fetchItems().then(saved => {
      if (this.entries.get(username)?.request === request) {
        this.entries.set(username, { saved, request });
      }
      return saved;
    }).catch(error => {
      if (this.entries.get(username)?.request === request) this.entries.delete(username);
      throw error;
    });
    this.entries.set(username, { request, saved: previous?.saved });
    return request;
  }

  retain(friends: { username: string }[]) {
    const names = new Set(friends.map(friend => friend.username));
    for (const name of this.entries.keys()) {
      if (!names.has(name)) this.entries.delete(name);
    }
  }
}
