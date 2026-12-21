import Link from "next/link";

import { contentFor } from "@/content";
import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { formatDate, mediaUrl, photoAlt, type GalleryAlbum } from "@/lib/api";

export async function AlbumCard({ album }: { album: GalleryAlbum }) {
  const locale = await getLocale();
  const { ui } = contentFor(locale);
  const date = formatDate(album.event_date, ui.common.dateLocale);
  const count = `${album.photo_count} ${album.photo_count === 1 ? ui.common.photo : ui.common.photos}`;
  return (
    <Link
      href={localizePath(locale, `/gallery/albums/${album.slug}`)}
      className="group block h-full overflow-hidden rounded-2xl bg-white ring-1 ring-navy-900/10 transition duration-300 hover:-translate-y-1 shadow-card hover:shadow-card-hover active:translate-y-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
    >
      <div className="aspect-[4/3] overflow-hidden bg-sky-100">
        {album.cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mediaUrl(album.cover.thumb_url) ?? ""}
            alt={photoAlt(album.cover, ui.gallery.photoFrom)}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : null}
      </div>
      <div className="p-5">
        <p className="text-sm text-ink-muted">{[date, count].filter(Boolean).join(" · ")}</p>
        <h3 className="mt-1 font-display text-xl font-extrabold text-navy-900">{album.title}</h3>
        {album.description ? <p className="mt-2 line-clamp-2 text-ink-muted">{album.description}</p> : null}
      </div>
    </Link>
  );
}
