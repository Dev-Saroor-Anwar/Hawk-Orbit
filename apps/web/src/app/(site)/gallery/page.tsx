import type { Metadata } from "next";

import { Container } from "@/components/container";
import { GalleryBrowser } from "@/components/gallery/gallery-browser";
import { PageIntro } from "@/components/page-intro";
import { getGalleryCategories, getGalleryPhotos } from "@/lib/gallery";

const intro = "Classroom sessions, workshops, student projects and the people behind Hawk Orbit.";

export const metadata: Metadata = {
  title: "Gallery",
  description: intro,
};

export default async function Page() {
  const [photos, categories] = await Promise.all([getGalleryPhotos(), getGalleryCategories()]);

  return (
    <>
      <PageIntro eyebrow="Gallery" title="Moments from our work." intro={intro} />
      <section>
        <Container className="py-16 sm:py-20">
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
