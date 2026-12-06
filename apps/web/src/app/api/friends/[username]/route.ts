import { getSession } from "@/lib/session";
import { areFriends } from "@/lib/friends-store";
import { getOwnedCollectibleIds } from "@/lib/collection-store";
import { getWishlistItemIds } from "@/lib/wishlist-store";

export async function GET(_request: Request, context: { params: Promise<{ username: string }> }) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const { username } = await context.params;
  if (!await areFriends(session.username, username)) return Response.json({ error: "Friend not found." }, { status: 404 });
  const [owned, wishlist] = await Promise.all([getOwnedCollectibleIds(username), getWishlistItemIds(username)]);
  return Response.json({ owned, wishlist }, { headers: { "Cache-Control": "private, no-store" } });
}
