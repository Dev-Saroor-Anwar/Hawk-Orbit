import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";

import { navLinks } from "@/content/site";
import { mediaUrl } from "@/lib/api";
import { getGalleryAlbums } from "@/lib/gallery";
import { absoluteUrl } from "@/lib/seo";

/** Every public page, plus one entry per published gallery album with its cover image. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");

  const pages: MetadataRoute.Sitemap = navLinks.map((link) => ({
    url: absoluteUrl(link.href),
    changeFrequency: link.href === "/" || link.href === "/gallery" ? "weekly" : "monthly",
    priority: link.href === "/" ? 1 : 0.8,
  }));
  pages.push({ url: absoluteUrl("/privacy-policy"), changeFrequency: "yearly", priority: 0.3 });

  const albums: MetadataRoute.Sitemap = (await getGalleryAlbums()).map((album) => {
    const cover = album.cover ? mediaUrl(album.cover.image_url) : null;
    return {
      url: absoluteUrl(`/gallery/albums/${album.slug}`),
      ...(album.event_date ? { lastModified: album.event_date } : {}),
      changeFrequency: "monthly",
      priority: 0.6,
      ...(cover ? { images: [cover] } : {}),
    };
  });

  return [...pages, ...albums];
}
