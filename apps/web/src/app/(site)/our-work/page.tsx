import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { Container } from "@/components/container";
import { AlbumCard } from "@/components/gallery/album-card";
import { JsonLd } from "@/components/json-ld";
import { PageIntro } from "@/components/page-intro";
import { SectionDivider } from "@/components/section-divider";
import { foundingBatch, impactStats, whatWeDo } from "@/content/site";
import { getGalleryAlbums } from "@/lib/gallery";
import { breadcrumbJsonLd, courseJsonLd, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Our Work and Programmes",
  description:
    "The programmes Hawk Orbit has run, starting with the Digital Skills Foundation Programme for the Founding Batch 2026: objectives, activities, skills covered and photographs.",
  path: "/our-work",
});

const eyebrow = "text-sm font-semibold tracking-wide text-sky-600 uppercase";

function DetailList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="font-display text-xl font-extrabold text-navy-900">{title}</h3>
      <ul className="mt-4 grid gap-3">
        {items.map((item) => (
          <li key={item} className="flex gap-3 leading-relaxed text-ink-muted">
            <span aria-hidden="true" className="mt-2.5 size-1.5 shrink-0 rounded-full bg-sky-500" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function Page() {
  const albums = (await getGalleryAlbums()).slice(0, 3);

  return (
    <>
      <JsonLd data={courseJsonLd()} />
      <JsonLd data={breadcrumbJsonLd([{ name: "Our Work", path: "/our-work" }])} />
      <PageIntro
        eyebrow="Our Work"
        title="The programmes, workshops and activities we have run."
        intro="A record of what Hawk Orbit has actually done: each programme with its objectives, activities, the skills covered and photographs from the sessions."
      />

      {/* Programmes */}
      <section id="programmes" className="scroll-mt-24">
        <Container className="py-14 lg:py-16">
          <p className={eyebrow}>Programmes</p>
          <h2 className="mt-3 max-w-3xl font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">
            Practical programmes built around real skills.
          </h2>

          <article className="mt-10 overflow-hidden rounded-3xl border border-navy-900/10 bg-paper shadow-panel">
            <header className="grid gap-8 bg-navy-900 p-8 text-white sm:p-10 lg:grid-cols-[1.3fr_1fr]">
              <div>
                <p className="inline-flex rounded-full bg-white/10 px-3 py-1 text-sm font-semibold text-sky-100">
                  {foundingBatch.batch}
                </p>
                <h3 className="mt-4 font-display text-3xl font-extrabold sm:text-4xl">{foundingBatch.title}</h3>
                <p className="mt-4 text-lg leading-relaxed text-white/80">{foundingBatch.description}</p>
                <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm">
                  <div>
                    <dt className="text-white/60">When</dt>
                    <dd className="mt-0.5 font-semibold">{foundingBatch.when}</dd>
                  </div>
                  <div>
                    <dt className="text-white/60">Duration</dt>
                    <dd className="mt-0.5 font-semibold">{foundingBatch.duration}</dd>
                  </div>
                  <div>
                    <dt className="text-white/60">Format</dt>
                    <dd className="mt-0.5 font-semibold">{foundingBatch.format}</dd>
                  </div>
                </dl>
              </div>
              <dl className="grid content-start grid-cols-2 gap-3">
                {foundingBatch.facts.map((fact) => (
                  <div key={fact.label} className="rounded-2xl bg-white/10 p-5 shadow-photo transition-colors hover:bg-white/15">
                    <dt className="text-sm text-white/70">{fact.label}</dt>
                    <dd className="mt-1 font-display text-4xl font-extrabold">{fact.value}</dd>
                  </div>
                ))}
              </dl>
            </header>

            <div className="grid gap-10 p-8 sm:p-10 lg:grid-cols-2">
              <DetailList title="Objectives" items={foundingBatch.objectives} />
              <DetailList title="Activities conducted" items={foundingBatch.activities} />
              <div>
                <h3 className="font-display text-xl font-extrabold text-navy-900">Skills covered</h3>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {foundingBatch.topics.map((topic, index) => (
                    <li
                      key={topic}
                      className="flex items-center gap-3 rounded-xl border border-navy-900/10 p-3.5 transition duration-300 hover:-translate-y-0.5 shadow-card hover:border-sky-500 hover:shadow-card-hover"
                    >
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-100 font-display text-sm font-extrabold text-navy-900">
                        {index + 1}
                      </span>
                      <span className="font-medium text-ink">{topic}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <DetailList title="Outcomes and learning experiences" items={foundingBatch.outcomes} />
            </div>

            <footer className="flex flex-wrap gap-3 border-t border-navy-900/10 bg-sky-50/60 p-8 sm:px-10">
              <ButtonLink href="/get-involved#student" arrow>
                Apply to learn
              </ButtonLink>
              <ButtonLink href="/gallery" variant="secondary">
                See photos from the batch
              </ButtonLink>
            </footer>
          </article>

          <p className="mt-6 text-ink-muted">More programmes will be added here as we run them.</p>
        </Container>
      </section>

      <SectionDivider from="bg-paper" to="text-sand" shape="wave" />

      {/* Impact and how we work */}
      <section className="bg-sand">
        <Container className="py-14 lg:py-16">
          <p className={eyebrow}>Our impact so far</p>
          <dl className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {impactStats.map((stat) => (
              <div key={stat.label} className="group border-t-2 border-navy-900 pt-5 transition-colors hover:border-sky-500">
                <dd className="font-display text-5xl font-extrabold text-navy-900 transition-colors group-hover:text-sky-600">{stat.value}</dd>
                <dt className="mt-2 text-ink-muted">{stat.label}</dt>
              </div>
            ))}
          </dl>

          <h2 className="mt-16 font-display text-3xl font-extrabold text-navy-900">How we work</h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {whatWeDo.map((item) => (
              <li key={item.title} className="rounded-2xl bg-paper p-7 transition duration-300 hover:-translate-y-1 shadow-card hover:shadow-card-hover">
                <h3 className="font-display text-lg font-extrabold text-navy-900">{item.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-muted">{item.body}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <SectionDivider from="bg-sand" to="text-paper" shape="arc" />

      {/* Photos */}
      <section>
        <Container className="py-14 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className={eyebrow}>Photographs</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold text-navy-900">From the gallery</h2>
            </div>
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
