import type { Metadata } from "next";
import Link from "next/link";

import { ButtonLink } from "@/components/button-link";
import { Container } from "@/components/container";
import { CourseCard } from "@/components/courses/course-card";
import { PhotoPlaceholder } from "@/components/photo-placeholder";
import { SectionDivider } from "@/components/section-divider";
import { SectionHeading } from "@/components/section-heading";
import { SiteImage } from "@/components/site-image";
import { TeamSection } from "@/components/team-section";
import { contentFor, fill } from "@/content";
import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { mediaUrl, photoAlt } from "@/lib/api";
import { getCourses } from "@/lib/courses";
import { getGalleryPhotos } from "@/lib/gallery";
import { pageMetadata } from "@/lib/seo";
import { getSiteImages } from "@/lib/site-images";
import { getTeam } from "@/lib/team";


/** A white card that lifts on hover. */
const card =
  "rounded-2xl border border-navy-900/10 bg-paper p-7 transition duration-300 hover:-translate-y-1 hover:border-navy-900/25 shadow-card hover:shadow-card-hover"
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, description: contentFor(locale).seo.siteDescription, path: "/" });
}

export default async function Home() {
  const locale = await getLocale();
  const { courseText, foundingBatch, galleryPreview, impactStats, involvement, latestUpdates, mission, site, vision, whatWeDo, ui } =
    contentFor(locale);
  const t = ui.home;
  const to = (path: string) => localizePath(locale, path);
  const [images, team, courses, featured, latest] = await Promise.all([
    getSiteImages(),
    getTeam(),
    getCourses(),
    getGalleryPhotos({ featured: true, limit: 5 }),
    getGalleryPhotos({ limit: 5 }),
  ]);
  // Featured photos first, topped up with the newest ones.
  const moments = [...featured, ...latest.filter((p) => !featured.some((f) => f.id === p.id))].slice(0, 5);

  return (
    <>
      {/* 1. Hero */}
      <section className="relative overflow-hidden">
        <Container className="relative grid items-center gap-10 pt-8 pb-14 sm:pt-12 sm:pb-16 lg:grid-cols-[1.05fr_1fr] lg:pt-14 lg:pb-20">
          <div>
            <p className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{t.heroEyebrow}</p>
            <h1 className="mt-4 font-display text-4xl leading-[1.05] font-extrabold tracking-tight text-navy-900 sm:text-6xl">
              {t.heroTitle}
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted">{site.description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href={to("/our-work")} arrow>
                {t.exploreWork}
              </ButtonLink>
              <ButtonLink href={to("/get-involved")} variant="secondary">
                {t.becomePart}
              </ButtonLink>
            </div>
          </div>
          <div className="grid grid-cols-6 grid-rows-6 gap-3 sm:gap-4">
            <SiteImage image={images.home_hero_main} label={t.heroImages.main} priority className="col-span-4 row-span-6 aspect-[4/5] h-full" />
            <SiteImage image={images.home_hero_top} label={t.heroImages.top} tone="navy" priority className="col-span-2 row-span-3" />
            <SiteImage image={images.home_hero_bottom} label={t.heroImages.bottom} tone="sand" priority className="col-span-2 row-span-3" />
          </div>
        </Container>
      </section>

      <SectionDivider from="bg-paper" to="text-sand" shape="wave" />

      {/* 2 and 3. About and mission */}
      <section className="relative overflow-hidden bg-sand">
        <Container className="relative grid gap-12 py-14 lg:grid-cols-2 lg:py-16">
          <SectionHeading
            eyebrow={t.aboutEyebrow}
            title={t.aboutTitle}
            intro={t.aboutIntro}
          />
          <div className="grid content-start gap-6 sm:grid-cols-2">
            <div className={`${card} border-t-4 border-t-sky-500`}>
              <h3 className="font-display text-xl font-extrabold text-navy-900">{t.mission}</h3>
              <p className="mt-3 leading-relaxed text-ink-muted">{mission}</p>
            </div>
            <div className={`${card} border-t-4 border-t-navy-900`}>
              <h3 className="font-display text-xl font-extrabold text-navy-900">{t.vision}</h3>
              <p className="mt-3 leading-relaxed text-ink-muted">{vision}</p>
            </div>
            <Link
              href={to("/about")}
              className="group inline-flex min-h-11 items-center gap-2 justify-self-start font-semibold text-navy-900 underline decoration-sky-500 decoration-2 underline-offset-6 transition-colors hover:text-sky-600 active:text-navy-950 sm:col-span-2"
            >
              {t.readStory}{" "}
              <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1">
                →
              </span>
            </Link>
          </div>
        </Container>
      </section>

      <SectionDivider from="bg-sand" to="text-paper" shape="arc" />

      {/* 4. What we do */}
      <section>
        <Container className="py-14 lg:py-16">
          <SectionHeading eyebrow={t.whatWeDoEyebrow} title={t.whatWeDoTitle} />
          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {whatWeDo.map((item, index) => (
              <li key={item.title} className={`${card} group relative overflow-hidden`}>
                <span
                  aria-hidden="true"
                  className="absolute top-5 right-5 font-display text-7xl leading-none font-black text-sky-500/30 transition-colors duration-300 group-hover:text-sky-500/50"
                >
                  0{index + 1}
                </span>
                <span aria-hidden="true" className="relative block h-1 w-10 rounded-full bg-sky-500 transition-all duration-300 group-hover:w-16" />
                <h3 className="relative mt-16 font-display text-lg font-extrabold text-navy-900">{item.title}</h3>
                <p className="relative mt-3 leading-relaxed text-ink-muted">{item.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Courses, once there are some on the website */}
      {courses.length > 0 ? (
        <section>
          <Container className="pb-14 lg:pb-16">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <SectionHeading eyebrow={courseText.list.eyebrow} title={courseText.list.title} />
              <ButtonLink href={to("/courses")} variant="secondary" arrow>
                {courseText.account.browse}
              </ButtonLink>
            </div>
            <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {courses.slice(0, 3).map((course) => (
                <li key={course.id}>
                  <CourseCard course={course} href={to(`/courses/${course.slug}`)} t={courseText} />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}

      <SectionDivider from="bg-paper" to="text-navy-900" shape="wave" flip />

      {/* 5. Founding Batch 2026 */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <Container className="relative grid gap-12 py-14 lg:grid-cols-2 lg:py-16">
          <div>
            <SectionHeading eyebrow={foundingBatch.batch} title={foundingBatch.title} intro={foundingBatch.summary} light />
            <dl className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {foundingBatch.facts.map((fact) => (
                <div key={fact.label} className="border-t border-white/25 pt-4">
                  <dt className="text-sm text-white/70">{fact.label}</dt>
                  <dd className="mt-1 font-display text-4xl font-extrabold">{fact.value}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-10 text-sm font-semibold tracking-wide text-sky-100 uppercase">{t.topicsCovered}</h3>
            <ul className="mt-4 flex flex-wrap gap-2">
              {foundingBatch.topics.map((topic) => (
                <li key={topic} className="rounded-full border border-white/25 px-4 py-2 text-sm transition-colors hover:border-white hover:bg-white/10">
                  {topic}
                </li>
              ))}
            </ul>
            <div className="mt-10">
              <ButtonLink href={to("/our-work#programmes")} variant="light" arrow>
                {t.seeProgramme}
              </ButtonLink>
            </div>
          </div>
          <div className="grid min-h-[26rem] grid-cols-2 grid-rows-2 gap-3 sm:gap-4">
            <SiteImage image={images.home_batch_main} label={t.batchImages.main} tone="navy" className="row-span-2 h-full" />
            <SiteImage image={images.home_batch_top} label={t.batchImages.top} tone="navy" className="h-full" />
            <SiteImage image={images.home_batch_bottom} label={t.batchImages.bottom} tone="navy" className="h-full" />
          </div>
        </Container>
      </section>

      <SectionDivider from="bg-navy-900" to="text-paper" shape="arc" />

      {/* 6. Moments from our work */}
      <section>
        <Container className="py-14 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading
              eyebrow={t.momentsEyebrow}
              title={t.momentsTitle}
              intro={t.momentsIntro}
            />
            <ButtonLink href={to("/gallery")} variant="secondary" arrow>
              {t.viewGallery}
            </ButtonLink>
          </div>
          <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:grid-rows-2">
            {moments.length > 0
              ? moments.map((photo, index) => (
                  <li key={photo.id} className={index === 0 ? "col-span-2 row-span-2" : ""}>
                    <Link
                      href={to(photo.album ? `/gallery/albums/${photo.album.slug}` : "/gallery")}
                      aria-label={fill(t.openInGallery, { name: photo.caption || photoAlt(photo, ui.gallery.photoFrom) })}
                      className={`group block overflow-hidden rounded-2xl bg-sky-100 shadow-photo transition duration-300 hover:shadow-card-hover active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${index === 0 ? "aspect-square h-full" : "aspect-square"}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={mediaUrl(index === 0 ? photo.image_url : photo.thumb_url) ?? ""}
                        alt={photoAlt(photo, ui.gallery.photoFrom)}
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </Link>
                  </li>
                ))
              : galleryPreview.map((photo, index) => (
                  <li key={photo.label} className={index === 0 ? "col-span-2 row-span-2" : ""}>
                    <PhotoPlaceholder
                      label={photo.label}
                      tone={index % 2 === 0 ? "sky" : "sand"}
                      className={index === 0 ? "aspect-square h-full" : "aspect-square"}
                    />
                  </li>
                ))}
          </ul>
        </Container>
      </section>

      <SectionDivider from="bg-paper" to="text-sky-50" shape="tilt" />

      {/* 7. Impact */}
      <section className="bg-sky-50">
        <Container className="py-14 lg:py-16">
          <SectionHeading eyebrow={t.impactEyebrow} title={t.impactTitle} />
          <dl className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {impactStats.map((stat) => (
              <div key={stat.label} className="group border-t-2 border-navy-900 pt-5 transition-colors hover:border-sky-500">
                <dd className="font-display text-5xl font-extrabold text-navy-900 transition-colors group-hover:text-sky-600 sm:text-6xl">{stat.value}</dd>
                <dt className="mt-2 text-ink-muted">{stat.label}</dt>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      <SectionDivider from="bg-sky-50" to="text-paper" shape="tilt" flip />

      {/* Team (shown once members are added in the admin panel) */}
      <TeamSection members={team} {...ui.team} />

      {/* 8. Get involved */}
      <section>
        <Container className="py-14 lg:py-16">
          <SectionHeading
            eyebrow={t.involvedEyebrow}
            title={t.involvedTitle}
            intro={t.involvedIntro}
          />
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {involvement.map((item) => (
              <li key={item.title} className={`${card} group relative flex flex-col`}>
                <h3 className="font-display text-lg font-extrabold text-navy-900">{item.title}</h3>
                <p className="mt-3 flex-1 leading-relaxed text-ink-muted">{item.body}</p>
                <Link
                  href={to(`/get-involved#${item.slug}`)}
                  className="mt-6 inline-flex min-h-11 items-center gap-2 self-start font-semibold text-sky-600 transition-colors after:absolute after:inset-0 after:rounded-2xl hover:text-navy-900 active:text-navy-950"
                >
                  {item.cta}{" "}
                  <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <SectionDivider from="bg-paper" to="text-sand" shape="wave" />

      {/* 9. Latest updates */}
      <section className="bg-sand">
        <Container className="py-14 lg:py-16">
          <SectionHeading eyebrow={t.updatesEyebrow} title={t.updatesTitle} />
          <ul className="mt-12 grid gap-6 lg:grid-cols-3">
            {latestUpdates.map((update) => (
              <li key={update.title} className={card}>
                <p className="text-sm text-ink-muted">
                  <span className="font-semibold text-sky-600">{update.category}</span> · {update.date}
                </p>
                <h3 className="mt-3 font-display text-lg leading-snug font-extrabold text-navy-900">{update.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-muted">{update.body}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <SectionDivider from="bg-sand" to="text-navy-900" shape="arc" />

      {/* Closing message */}
      <section className="relative overflow-hidden bg-navy-900">
        <Container className="relative flex flex-col items-start gap-8 py-16 lg:flex-row lg:items-center lg:justify-between">
          <p className="max-w-3xl font-display text-3xl leading-tight font-extrabold text-white sm:text-4xl">
            {site.centralMessage}
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={to("/get-involved")} variant="light" arrow>
              {t.joinUs}
            </ButtonLink>
            <ButtonLink href={to("/contact")} variant="ghostLight">
              {t.contact}
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  );
}
