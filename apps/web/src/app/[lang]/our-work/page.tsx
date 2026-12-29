import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { Container } from "@/components/container";
import { AlbumCard } from "@/components/gallery/album-card";
import { introPhotos } from "@/components/gallery/intro-photos";
import { PhotoTile } from "@/components/gallery/photo-tile";
import { JsonLd } from "@/components/json-ld";
import { PageIntro } from "@/components/page-intro";
import { SectionDivider } from "@/components/section-divider";
import { contentFor } from "@/content";
import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { getGalleryAlbums, getGalleryPhotos } from "@/lib/gallery";
import { breadcrumbJsonLd, courseJsonLd, pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, ...contentFor(locale).seo.pages.ourWork, path: "/our-work" });
}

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
  const [allAlbums, photos] = await Promise.all([getGalleryAlbums(), getGalleryPhotos()]);
  const albums = allAlbums.slice(0, 3);
  const locale = await getLocale();
  const { foundingBatch, impactStats, whatWeDo, ui } = contentFor(locale);
  const t = ui.ourWork;
  const to = (path: string) => localizePath(locale, path);

  return (
    <>
      <JsonLd data={courseJsonLd(locale)} />
      <JsonLd data={breadcrumbJsonLd(locale, [{ name: t.eyebrow, path: "/our-work" }])} />
      <PageIntro eyebrow={t.eyebrow} title={t.title} intro={t.intro} aside={introPhotos(photos, ui.gallery.photoFrom, 3)} />

      {/* Programmes */}
      <section id="programmes" className="scroll-mt-24">
        <Container className="pt-8 pb-14 lg:pb-16">
          <p className={eyebrow}>{t.programmes}</p>
          <h2 className="mt-3 max-w-3xl font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">
            {t.programmesTitle}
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
                    <dt className="text-white/60">{t.when}</dt>
                    <dd className="mt-0.5 font-semibold">{foundingBatch.when}</dd>
                  </div>
                  <div>
                    <dt className="text-white/60">{t.duration}</dt>
                    <dd className="mt-0.5 font-semibold">{foundingBatch.duration}</dd>
                  </div>
                  <div>
                    <dt className="text-white/60">{t.format}</dt>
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
              <DetailList title={t.objectives} items={foundingBatch.objectives} />
              <DetailList title={t.activities} items={foundingBatch.activities} />
              <div>
                <h3 className="font-display text-xl font-extrabold text-navy-900">{t.skills}</h3>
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
              <DetailList title={t.outcomes} items={foundingBatch.outcomes} />
            </div>

            <footer className="flex flex-wrap gap-3 border-t border-navy-900/10 bg-sky-50/60 p-8 sm:px-10">
              <ButtonLink href={to("/get-involved#student")} arrow>
                {t.apply}
              </ButtonLink>
              <ButtonLink href={to("/gallery")} variant="secondary">
                {t.seePhotos}
              </ButtonLink>
            </footer>
          </article>

          <p className="mt-6 text-ink-muted">{t.more}</p>
        </Container>
      </section>

      <SectionDivider from="bg-paper" to="text-sand" shape="wave" />

      {/* Impact and how we work */}
      <section className="bg-sand">
        <Container className="py-14 lg:py-16">
          <p className={eyebrow}>{t.impact}</p>
          <dl className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {impactStats.map((stat) => (
              <div key={stat.label} className="group border-t-2 border-navy-900 pt-5 transition-colors hover:border-sky-500">
                <dd className="font-display text-5xl font-extrabold text-navy-900 transition-colors group-hover:text-sky-600">{stat.value}</dd>
                <dt className="mt-2 text-ink-muted">{stat.label}</dt>
              </div>
            ))}
          </dl>

          <h2 className="mt-16 font-display text-3xl font-extrabold text-navy-900">{t.howWeWork}</h2>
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
              <p className={eyebrow}>{t.photographs}</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold text-navy-900">{t.fromGallery}</h2>
            </div>
            <ButtonLink href={to("/gallery")} variant="secondary" arrow>
              {t.viewGallery}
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
          ) : photos.length > 0 ? (
            // No albums yet, so show some photos instead, different from the ones up top.
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {[...photos.slice(6), ...photos.slice(0, 6)].slice(0, 4).map((photo) => (
                <li key={photo.id}>
                  <PhotoTile photo={photo} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-ink-muted">{t.albumsSoon}</p>
          )}
        </Container>
      </section>
    </>
  );
}
