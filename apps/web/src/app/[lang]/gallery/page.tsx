import type { Metadata } from "next";

import { Container } from "@/components/container";
import { AlbumCard } from "@/components/gallery/album-card";
import { GalleryBrowser } from "@/components/gallery/gallery-browser";
import { PageIntro } from "@/components/page-intro";
import { getGalleryAlbums, getGalleryCategories, getGalleryPhotos } from "@/lib/gallery";
import { pageMetadata } from "@/lib/seo";

const intro = "Classroom sessions, workshops, student projects and the people behind Hawk Orbit.";

export const metadata: Metadata = pageMetadata({
  title: "Gallery: Photos from Our Sessions",
  description:
    "Photos from Hawk Orbit classroom sessions, workshops, student presentations and projects, organised into albums for each day of our programmes.",
  path: "/gallery",
});

export default async function Page() {
  const [photos, categories, albums] = await Promise.all([
    getGalleryPhotos(),
    getGalleryCategories(),
    getGalleryAlbums(),
  ]);

  return (
    <>
      <PageIntro eyebrow="Gallery" title="Moments from our work." intro={intro} />
      {albums.length > 0 ? (
        <section aria-labelledby="albums-heading">
          <Container className="pt-16 sm:pt-20">
            <h2 id="albums-heading" className="font-display text-3xl font-extrabold text-navy-900">
              Albums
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
        <Container className="py-16 sm:py-20">
          {albums.length > 0 && photos.length > 0 ? (
            <h2 id="photos-heading" className="mb-8 font-display text-3xl font-extrabold text-navy-900">
              All photos
            </h2>
          ) : null}
          {photos.length > 0 ? (
            <GalleryBrowser photos={photos} categories={categories} />
          ) : (
            <div className="rounded-2xl border border-dashed border-navy-900/20 p-12 text-center">
              <h2 className="font-display text-2xl font-extrabold text-navy-900">Photos are on their way</h2>
              <p className="mx-auto mt-3 max-w-md text-ink-muted">
                We are adding photographs from the Founding Batch 2026. Check back soon.
              </p>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
