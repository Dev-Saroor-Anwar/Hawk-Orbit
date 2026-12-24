import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { Container } from "@/components/container";
import { introPhotos } from "@/components/gallery/intro-photos";
import { PageIntro } from "@/components/page-intro";
import { SectionDivider } from "@/components/section-divider";
import { TeamSection } from "@/components/team-section";
import { contentFor } from "@/content";
import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { getGalleryPhotos } from "@/lib/gallery";
import { getTeam } from "@/lib/team";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, ...contentFor(locale).seo.pages.about, path: "/about" });
}

const eyebrow = "text-sm font-semibold tracking-wide text-sky-600 uppercase";
const heading = "mt-3 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl";

export default async function Page() {
  const [team, photos] = await Promise.all([getTeam(), getGalleryPhotos()]);
  const locale = await getLocale();
  const { about, mission, site, vision, ui } = contentFor(locale);
  const t = ui.about;
  const to = (path: string) => localizePath(locale, path);

  return (
    <>
      <PageIntro eyebrow={t.eyebrow} title={t.title} intro={t.intro} aside={introPhotos(photos, ui.gallery.photoFrom)} />

      {/* Who we are and our story */}
      <section>
        <Container className="grid gap-12 pt-8 pb-14 lg:grid-cols-2 lg:gap-16 lg:pb-16">
          <div>
            <p className={eyebrow}>{t.whoWeAre}</p>
            <h2 className={heading}>{t.whoWeAreTitle}</h2>
            {about.whoWeAre.map((paragraph) => (
              <p key={paragraph} className="mt-5 text-lg leading-relaxed text-ink-muted">
                {paragraph}
              </p>
            ))}
          </div>
          <div className="lg:border-l lg:border-navy-900/10 lg:pl-16">
            <p className={eyebrow}>{t.story}</p>
            <h2 className={heading}>{t.storyTitle}</h2>
            {about.story.map((paragraph) => (
              <p key={paragraph} className="mt-5 text-lg leading-relaxed text-ink-muted">
                {paragraph}
              </p>
            ))}
          </div>
        </Container>
      </section>

      <SectionDivider from="bg-paper" to="text-sand" shape="wave" />

      {/* Mission and vision */}
      <section className="bg-sand">
        <Container className="grid gap-6 py-14 md:grid-cols-2 lg:py-16">
          {[
            { label: t.mission, text: mission, accent: "before:bg-sky-500" },
            { label: t.vision, text: vision, accent: "before:bg-navy-900" },
          ].map((item) => (
            <div
              key={item.label}
              className={`relative overflow-hidden rounded-2xl bg-paper p-8 transition duration-300 before:absolute before:inset-x-0 before:top-0 before:h-1.5 hover:-translate-y-1 shadow-card hover:shadow-card-hover sm:p-10 ${item.accent}`}
            >
              <h2 className="font-display text-2xl font-extrabold text-navy-900">{item.label}</h2>
              <p className="mt-4 text-xl leading-relaxed text-ink">{item.text}</p>
            </div>
          ))}
        </Container>
      </section>

      <SectionDivider from="bg-sand" to="text-navy-900" shape="arc" />

      {/* Philosophy */}
      <section className="bg-navy-900 text-white">
        <Container className="py-16 lg:py-20">
          <p className="text-sm font-semibold tracking-wide text-sky-100 uppercase">{t.philosophy}</p>
          <div className="mt-4 grid gap-6 lg:grid-cols-[1.7fr_1fr] lg:items-end lg:gap-16">
            <blockquote className="font-display text-3xl leading-tight font-extrabold text-balance sm:text-4xl lg:text-5xl">
              “{about.philosophy.quote}”
            </blockquote>
            <p className="text-lg leading-relaxed text-white/80 lg:border-l-2 lg:border-sky-500 lg:pl-8">{about.philosophy.body}</p>
          </div>
        </Container>
      </section>

      <SectionDivider from="bg-navy-900" to="text-paper" shape="arc" />

      {/* Approach */}
      <section>
        <Container className="py-14 lg:py-16">
          <p className={eyebrow}>{t.approach}</p>
          <h2 className={heading}>{t.approachTitle}</h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {about.approach.map((item, index) => (
              <li
                key={item.title}
                className="group rounded-2xl border border-navy-900/10 bg-paper p-7 transition duration-300 hover:-translate-y-1 hover:border-navy-900/25 shadow-card hover:shadow-card-hover"
              >
                <span className="inline-flex size-10 items-center justify-center rounded-full bg-sky-100 font-display font-extrabold text-navy-900 transition-colors group-hover:bg-navy-900 group-hover:text-white">
                  {index + 1}
                </span>
                <h3 className="mt-5 font-display text-lg font-extrabold text-navy-900">{item.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-muted">{item.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <TeamSection members={team} {...ui.team} title={t.teamTitle} className="bg-sky-50/60" />

      <section>
        <Container className="flex flex-col items-start gap-6 py-14 lg:flex-row lg:items-center lg:justify-between lg:py-16">
          <p className="max-w-2xl font-display text-2xl leading-snug font-extrabold text-navy-900 sm:text-3xl">
            {site.centralMessage}
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={to("/our-work")} arrow>
              {t.seeWork}
            </ButtonLink>
            <ButtonLink href={to("/get-involved")} variant="secondary">
              {t.getInvolved}
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  );
}
