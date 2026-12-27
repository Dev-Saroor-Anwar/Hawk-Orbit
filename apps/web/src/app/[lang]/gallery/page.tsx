import type { Metadata } from "next";

import { Container } from "@/components/container";
import { AlbumCard } from "@/components/gallery/album-card";
import { GalleryBrowser } from "@/components/gallery/gallery-browser";
import { introPhotos } from "@/components/gallery/intro-photos";
import { Outage } from "@/components/outage";
import { PageIntro } from "@/components/page-intro";
import { contentFor } from "@/content";
import { getLocale } from "@/i18n/server";
import { getGalleryAlbums, getGalleryCategories, readGalleryPhotos } from "@/lib/gallery";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, ...contentFor(locale).seo.pages.gallery, path: "/gallery" });
}

export default async function Page() {
  const locale = await getLocale();
  const { ui } = contentFor(locale);
  const t = ui.galleryPage;
  const [loaded, categories, albums] = await Promise.all([
    readGalleryPhotos(),
    getGalleryCategories(),
    getGalleryAlbums(),
  ]);
  const photos = loaded ?? [];

  // Each category's first photo is its tile below, so the top of the page uses others.
  const introChoices = photos.filter(
    (photo, index) => photos.findIndex((other) => other.category?.id === photo.category?.id) !== index,
  );

  return (
    <>
      <PageIntro eyebrow={t.eyebrow} title={t.title} intro={t.intro} aside={introPhotos(introChoices, ui.gallery.photoFrom)} />
      {albums.length > 0 ? (
        <section aria-labelledby="albums-heading">
          <Container className="pt-6 sm:pt-8">
            <h2 id="albums-heading" className="font-display text-3xl font-extrabold text-navy-900">
              {t.albums}
            </h2>
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {albums.map((album) => (
                <li key={album.id}>
                  <AlbumCard album={album} />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}
      <section aria-labelledby={albums.length > 0 ? "photos-heading" : undefined}>
        <Container className={`pb-16 sm:pb-20 ${albums.length > 0 ? "pt-16" : "pt-6 sm:pt-8"}`}>
          {albums.length > 0 && photos.length > 0 ? (
            <h2 id="photos-heading" className="mb-8 font-display text-3xl font-extrabold text-navy-900">
              {t.allPhotos}
            </h2>
          ) : null}
          {loaded === null ? (
            <Outage locale={locale} />
          ) : photos.length > 0 ? (
            <GalleryBrowser photos={photos} categories={categories} labels={{ ...ui.gallery, photo: ui.common.photo, photos: ui.common.photos, dateLocale: ui.common.dateLocale }} />
          ) : (
            <div className="rounded-2xl border border-dashed border-navy-900/20 p-12 text-center">
              <h2 className="font-display text-2xl font-extrabold text-navy-900">{t.emptyTitle}</h2>
              <p className="mx-auto mt-3 max-w-md text-ink-muted">
                {t.emptyBody}
              </p>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
