import artwork from "./official-artwork.json" with { type: "json" };
import externalArtwork from "./external-artwork.json" with { type: "json" };
import { catalog as baseCatalog } from "./hirono-catalog.js";

import type { Release, ArtworkSourceKind, CollectibleItem } from "./catalog.ts";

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

