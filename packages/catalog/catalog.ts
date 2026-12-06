import artwork from "./official-artwork.json";
import externalArtwork from "./external-artwork.json";
import { catalog as baseCatalog } from "./hirono-catalog.js";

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

type BaseRelease = Omit<Release, "coverImage" | "items"> & {
  coverImage?: string;
  items: Array<Omit<CollectibleItem, "image"> & { image?: { src: string; alt: string } | null }>;
};

const itemArtwork = artwork.items as Record<string, string>;
const coverArtwork = artwork.covers as Record<string, string>;
const sourceArtwork = artwork.sources as Record<string, string>;
type ExternalArtworkEntry = {
  src: string;
  sourceUrl: string;
  provider: string;
  attribution?: string;
};
const externalItemArtwork = externalArtwork.items as Record<string, ExternalArtworkEntry>;
const externalCoverArtwork = externalArtwork.covers as Record<string, ExternalArtworkEntry>;

export const releases: Release[] = (baseCatalog as BaseRelease[])
  .map((release) => {
    const items = release.items.map((item) => {
      const external = externalItemArtwork[item.id];
      const officialSrc = itemArtwork[item.id] || null;
      const providedSrc = item.image?.src || null;
      const src = external?.src || officialSrc || providedSrc;
      const sourceKind: ArtworkSourceKind = external
        ? "external"
        : officialSrc || providedSrc?.includes("popmart.com")
          ? "official"
          : providedSrc
            ? "provided"
            : "unknown";
      return {
        ...item,
        image: {
          src,
          alt: item.image?.alt || `${item.name} from ${release.name}`,
          official: sourceKind === "official",
          sourceKind,
          sourceUrl: external?.sourceUrl || null,
          provider: external?.provider || null,
        },
      };
    });

    const externalCover = externalCoverArtwork[release.id];
    return {
      ...release,
      sourceUrl: sourceArtwork[release.id] || release.sourceUrl,
      coverImage: externalCover?.src || coverArtwork[release.id] || release.coverImage || items[0].image.src,
      items,
    };
  })
  .sort((a, b) => {
    if (a.year === null) return b.year === null ? a.name.localeCompare(b.name) : 1;
    if (b.year === null) return -1;
    if (a.year !== b.year) return b.year - a.year;
    if (a.releaseDate && b.releaseDate) return b.releaseDate.localeCompare(a.releaseDate);
    if (a.releaseDate) return -1;
    if (b.releaseDate) return 1;
    return a.name.localeCompare(b.name);
  });

export const allReleasedItemIds = new Set(
  releases.filter((release) => release.status !== "upcoming").flatMap((release) => release.items.map((item) => item.id)),
);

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
