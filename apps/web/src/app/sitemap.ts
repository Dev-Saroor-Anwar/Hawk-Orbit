import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";

import { contentFor } from "@/content";
import { locales, localizePath } from "@/i18n/config";
import { mediaUrl } from "@/lib/api";
import { getGalleryAlbums } from "@/lib/gallery";
import { absoluteUrl, languageAlternates } from "@/lib/seo";

/** One sitemap entry per language for a page, each listing the page's other languages. */
function entries(path: string, details: Omit<MetadataRoute.Sitemap[number], "url">): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(
    Object.entries(languageAlternates(path)).map(([language, href]) => [language, absoluteUrl(href)]),
  );
  return locales.map((locale) => ({
    url: absoluteUrl(localizePath(locale, path)),
    alternates: { languages },
    ...details,
  }));
}

/** Every public page in each language, plus each published gallery album with its cover image. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");

  const pages: MetadataRoute.Sitemap = contentFor("en").navLinks.flatMap((link) =>
    entries(link.href, {
      changeFrequency: link.href === "/" || link.href === "/gallery" ? "weekly" : "monthly",
      priority: link.href === "/" ? 1 : 0.8,
    }),
  );
  pages.push(...entries("/privacy-policy", { changeFrequency: "yearly", priority: 0.3 }));

  const albums: MetadataRoute.Sitemap = (await getGalleryAlbums()).flatMap((album) => {
    const cover = album.cover ? mediaUrl(album.cover.image_url) : null;
    return entries(`/gallery/albums/${album.slug}`, {
      ...(album.event_date ? { lastModified: album.event_date } : {}),
      changeFrequency: "monthly",
      priority: 0.6,
      ...(cover ? { images: [cover] } : {}),
    });
  });

  return [...pages, ...albums];
}
