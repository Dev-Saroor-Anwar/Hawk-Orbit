import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { Container } from "@/components/container";
import { AlbumCard } from "@/components/gallery/album-card";
import { PageIntro } from "@/components/page-intro";
import { foundingBatch, impactStats, whatWeDo } from "@/content/site";
import { getGalleryAlbums } from "@/lib/gallery";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Our Work and Impact",
  description:
    "See what Hawk Orbit has done so far: the Founding Batch 2026, the skills our learners gained, photographs from our sessions and the outcomes that followed.",
  path: "/our-work",
});

export default async function Page() {
  const albums = (await getGalleryAlbums()).slice(0, 3);

  return (
    <>
      <PageIntro
        eyebrow="Our Work"
        title="The programmes, workshops and activities we have run."
        intro="A record of what Hawk Orbit has done, with photographs, outcomes and what learners took away."
      />
      <section>
        <Container className="py-16 sm:py-20">
          <p className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{foundingBatch.batch}</p>
          <h2 className="mt-3 max-w-3xl font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">{foundingBatch.title}</h2>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-muted">{foundingBatch.summary}</p>
          <dl className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {impactStats.map((stat) => (
              <div key={stat.label} className="group border-t-2 border-navy-900 pt-5 transition-colors hover:border-sky-500">
                <dd className="font-display text-5xl font-extrabold text-navy-900 transition-colors group-hover:text-sky-600">{stat.value}</dd>
                <dt className="mt-2 text-ink-muted">{stat.label}</dt>
              </div>
            ))}
          </dl>
        </Container>
      </section>
      <section className="bg-sand">
        <Container className="py-16 sm:py-20">
          <h2 className="font-display text-3xl font-extrabold text-navy-900">How we work</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {whatWeDo.map((item) => (
              <li key={item.title} className="rounded-2xl bg-paper p-7 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-navy-900/10">
                <h3 className="font-display text-lg font-extrabold text-navy-900">{item.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-muted">{item.body}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>
      <section>
        <Container className="py-16 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="font-display text-3xl font-extrabold text-navy-900">From the gallery</h2>
            <ButtonLink href="/gallery" variant="secondary" arrow>
              View the full gallery
            </ButtonLink>
          </div>
          {albums.length > 0 ? (
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {albums.map((album) => (
                <li key={album.id}>
                  <AlbumCard album={album} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-ink-muted">Photo albums from our sessions will appear here soon.</p>
          )}
        </Container>
      </section>
    </>
  );
}
