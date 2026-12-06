import "server-only";
import { cache } from "react";
import { releasedItemIds, type Release } from "@hirono/catalog";
import { releases as initialCatalog } from "@hirono/catalog/source";
import { getSupabaseAdmin } from "./supabase-admin";

export const getCatalog = cache(async (): Promise<Release[]> => {
  const { data, error } = await getSupabaseAdmin().storage.from("catalog").download("v1.json", {}, { cache: "no-store" });
  if (error) {
    // New installations can serve the original catalog until their first publication.
    if (/^(bucket not found|object not found|the resource was not found|not found)$/i.test(error.message)) return initialCatalog;
    throw new Error("Could not load the published catalog.", { cause: error });
  }
  const catalog = JSON.parse(await data.text());
  if (!Array.isArray(catalog) || !catalog.length) throw new Error("Invalid catalog snapshot.");
  return catalog;
});

export const getReleasedItemIds = cache(async () => releasedItemIds(await getCatalog()));
