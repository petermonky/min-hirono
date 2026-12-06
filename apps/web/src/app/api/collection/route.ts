import { NextResponse } from "next/server";
import { getReleasedItemIds } from "@/lib/catalog";
import {
  addOwnedCollectibles,
  getOwnedCollectibleIds,
  removeOwnedCollectibles,
  setCollectibleOwned,
} from "@/lib/collection-store";
import { getSession } from "@/lib/session";

const unauthorized = () => NextResponse.json({ error: "Archive locked." }, { status: 401 });
const invalid = () => NextResponse.json({ error: "Invalid collection update." }, { status: 400 });

function validItemIds(value: unknown, allReleasedItemIds: Set<string>) {
  if (!Array.isArray(value) || value.length > allReleasedItemIds.size) return null;
  if (!value.every((id): id is string => typeof id === "string" && allReleasedItemIds.has(id))) return null;
  return [...new Set(value)];
}
export async function GET() {
  const session = await getSession();
  if (!session) return unauthorized();
  try {
    return NextResponse.json({ owned: await getOwnedCollectibleIds(session.username) });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not load the collection." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return unauthorized();
  try {
    const payload = await request.json();
    if (typeof payload.itemId !== "string" || !(await getReleasedItemIds()).has(payload.itemId) || typeof payload.owned !== "boolean") return invalid();
    await setCollectibleOwned(session.username, payload.itemId, payload.owned);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not save that collectible." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return unauthorized();
  try {
    const payload = await request.json();
    if (payload.expectedUsername !== session.username) return NextResponse.json({ error: "Confirm the import for the current account." }, { status: 409 });
    const itemIds = validItemIds(payload.owned, await getReleasedItemIds());
    if (!itemIds) return invalid();
    await addOwnedCollectibles(session.username, itemIds);
    return NextResponse.json({ owned: await getOwnedCollectibleIds(session.username) });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not move the saved collection." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) return unauthorized();
  try {
    const payload = await request.json();
    if (payload.all === true) {
      await removeOwnedCollectibles(session.username);
    } else {
      const itemIds = validItemIds(payload.itemIds, await getReleasedItemIds());
      if (!itemIds) return invalid();
      await removeOwnedCollectibles(session.username, itemIds);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not clear the collection." }, { status: 503 });
  }
}
