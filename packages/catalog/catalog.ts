export type Category = "figures" | "plush" | "accessories" | "collaborations";
export type Rarity = "standard" | "secret" | "special";
export type CatalogTag = "mixed-ip";
export type SourceKind = "official" | "official-archive";
export type ArtworkSourceKind = "official" | "external" | "provided" | "unknown";

export interface CollectibleItem {
  id: string;
  name: string;
  rarity: Rarity;
  odds: string | null;
  image: {
    src: string | null;
    alt: string;
    official: boolean;
    sourceKind: ArtworkSourceKind;
    sourceUrl: string | null;
    provider: string | null;
  };
}

export interface Release {
  id: string;
  name: string;
  releaseDate: string | null;
  year: number | null;
  type: string;
  category: Category;
  collectionType: "blind-box" | "standalone";
  collaboration?: string | null;
  description?: string;
  palette?: [string, string];
  sourceUrl?: string;
  sourceKind: SourceKind;
  tags: CatalogTag[];
  coverImage: string | null;
  status?: "upcoming";
  items: CollectibleItem[];
}

export function releasedItemIds(releases: Release[]) {
  return new Set(releases.filter(release => release.status !== "upcoming")
    .flatMap(release => release.items.map(item => item.id)));
}

export type OwnershipFilter = "all" | "owned" | "missing" | "wishlist";
export function filterCollection(catalog: Release[], filters: {
  query: string; category: Category | "all"; mixedOnly: boolean; ownership: OwnershipFilter;
  owned: ReadonlySet<string>; wishlist: ReadonlySet<string>;
}) {
  const term = filters.query.trim().toLowerCase();
  return catalog.flatMap(release => {
    if (filters.category !== "all" && filters.category !== release.category) return [];
    const mixed = release.tags.includes("mixed-ip");
    if (filters.mixedOnly && !mixed) return [];
    const releaseText = [release.name, release.type, release.collaboration, release.description, mixed ? "mixed IP" : null]
      .filter(Boolean).join(" ").toLowerCase();
    const releaseMatches = !term || releaseText.includes(term);
    const visibleItems = release.items.filter(item => {
      if (!releaseMatches && !item.name.toLowerCase().includes(term)) return false;
      if (filters.ownership === "owned") return filters.owned.has(item.id);
      if (filters.ownership === "missing") return !filters.owned.has(item.id);
      if (filters.ownership === "wishlist") return filters.wishlist.has(item.id);
      return true;
    });
    return visibleItems.length ? [{ ...release, visibleItems }] : [];
  });
}
