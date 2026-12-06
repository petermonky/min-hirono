import { releasedItemIds, type Release } from "@hirono/catalog";
import { request } from "./api";
import { useSessionLoad } from "./use-session-load";

async function loadCatalog() {
  const { releases } = await request<{ releases: Release[] }>("catalog");
  return { releases, releasedIds: releasedItemIds(releases) };
}

export function useCatalog() {
  const { data: catalog, failed, refresh } = useSessionLoad(loadCatalog);
  return { catalog, failed, refresh };
}
