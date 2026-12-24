import Link from "next/link";

import { contentFor, fill } from "@/content";
import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { mediaUrl, photoAlt, type GalleryPhoto } from "@/lib/api";

/** A square photo that opens its album, or the gallery if it isn't in one. */
export async function PhotoTile({ photo, large = false }: { photo: GalleryPhoto; large?: boolean }) {
  const locale = await getLocale();
  const { ui } = contentFor(locale);
  const alt = photoAlt(photo, ui.gallery.photoFrom);
  return (
    <Link
      href={localizePath(locale, photo.album ? `/gallery/albums/${photo.album.slug}` : "/gallery")}
      aria-label={fill(ui.home.openInGallery, { name: photo.caption || alt })}
      className={`group block aspect-square overflow-hidden rounded-2xl bg-sky-100 shadow-photo transition duration-300 hover:shadow-card-hover active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${large ? "h-full" : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={mediaUrl(large ? photo.image_url : photo.thumb_url) ?? ""}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
    </Link>
  );
}
