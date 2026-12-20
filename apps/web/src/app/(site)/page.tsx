import type { Metadata } from "next";
import Link from "next/link";

import { ButtonLink } from "@/components/button-link";
import { Container } from "@/components/container";
import { PhotoPlaceholder } from "@/components/photo-placeholder";
import { SectionHeading } from "@/components/section-heading";
import { SiteImage } from "@/components/site-image";
import { TeamSection } from "@/components/team-section";
import {
  foundingBatch,
  galleryPreview,
  impactStats,
  involvement,
  latestUpdates,
  mission,
  site,
  vision,
  whatWeDo,
} from "@/content/site";
import { mediaUrl, photoAlt } from "@/lib/api";
import { getGalleryPhotos } from "@/lib/gallery";
import { pageMetadata, siteDescription } from "@/lib/seo";
import { getSiteImages } from "@/lib/site-images";
import { getTeam } from "@/lib/team";

export const metadata: Metadata = pageMetadata({ description: siteDescription, path: "/" });

export default async function Home() {
  const [images, team, featured, latest] = await Promise.all([
    getSiteImages(),
    getTeam(),
    getGalleryPhotos({ featured: true, limit: 5 }),
    getGalleryPhotos({ limit: 5 }),
  ]);
  // Featured photos first, topped up with the newest ones.
  const moments = [...featured, ...latest.filter((p) => !featured.some((f) => f.id === p.id))].slice(0, 5);

  return (
    <>
      {/* 1. Hero */}
      <section className="relative overflow-hidden">
        <Container className="grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.05fr_1fr] lg:py-28">
          <div>
            <p className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Education without barriers</p>
            <h1 className="mt-4 font-display text-4xl leading-[1.05] font-extrabold tracking-tight text-navy-900 sm:text-6xl">
              Bridging the Gap Between Potential and Opportunity.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted">{site.description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/our-work">Explore Our Work</ButtonLink>
              <ButtonLink href="/get-involved" variant="secondary">
                Become a Part of Hawk Orbit
              </ButtonLink>
            </div>
          </div>
          <div className="grid grid-cols-6 grid-rows-6 gap-3 sm:gap-4">
            <SiteImage image={images.home_hero_main} label="Founding Batch 2026" priority className="col-span-4 row-span-6 aspect-[4/5] h-full" />
            <SiteImage image={images.home_hero_top} label="Classroom" tone="navy" priority className="col-span-2 row-span-3" />
            <SiteImage image={images.home_hero_bottom} label="Workshop" tone="sand" priority className="col-span-2 row-span-3" />
          </div>
        </Container>
      </section>

      {/* 2 and 3. About and mission */}
      <section className="border-y border-navy-900/10 bg-sand">
        <Container className="grid gap-12 py-20 lg:grid-cols-2 lg:py-24">
          <SectionHeading
            eyebrow="About Hawk Orbit"
            title="Financial circumstances should never decide who gets to learn."
            intro="Hawk Orbit is an education initiative for people who deserve access to learning but face financial barriers. We create accessible learning spaces where people build practical skills, discover their potential and reach real opportunities."
          />
          <div className="grid content-start gap-6 sm:grid-cols-2">
            <div className="rounded-2xl bg-paper p-7">
              <h3 className="font-display text-xl font-extrabold text-navy-900">Our Mission</h3>
              <p className="mt-3 leading-relaxed text-ink-muted">{mission}</p>
            </div>
            <div className="rounded-2xl bg-paper p-7">
              <h3 className="font-display text-xl font-extrabold text-navy-900">Our Vision</h3>
              <p className="mt-3 leading-relaxed text-ink-muted">{vision}</p>
            </div>
            <Link
              href="/about"
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-navy-900 underline decoration-sky-500 decoration-2 underline-offset-6 hover:text-sky-600 sm:col-span-2"
            >
              Read our story <span aria-hidden="true">→</span>
            </Link>
          </div>
        </Container>
      </section>

      {/* 4. What we do */}
      <section>
        <Container className="py-20 lg:py-24">
          <SectionHeading eyebrow="What we do" title="Practical learning that leads somewhere." />
          <ol className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-navy-900/10 bg-navy-900/10 sm:grid-cols-2 lg:grid-cols-4">
            {whatWeDo.map((item, index) => (
              <li key={item.title} className="bg-paper p-7">
                <span className="font-display text-sm font-extrabold text-sky-500">0{index + 1}</span>
                <h3 className="mt-4 font-display text-lg font-extrabold text-navy-900">{item.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-muted">{item.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* 5. Founding Batch 2026 */}
      <section className="bg-navy-900 text-white">
        <Container className="grid gap-12 py-20 lg:grid-cols-2 lg:py-24">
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
            <h3 className="mt-10 text-sm font-semibold tracking-wide text-sky-100 uppercase">Topics covered</h3>
            <ul className="mt-4 flex flex-wrap gap-2">
              {foundingBatch.topics.map((topic) => (
                <li key={topic} className="rounded-full border border-white/25 px-4 py-2 text-sm">
                  {topic}
                </li>
              ))}
            </ul>
            <div className="mt-10">
              <ButtonLink href="/programmes" variant="light">
                See the programme
              </ButtonLink>
            </div>
          </div>
          <div className="grid min-h-[26rem] grid-cols-2 grid-rows-2 gap-3 sm:gap-4">
            <SiteImage image={images.home_batch_main} label="Students at work" tone="navy" className="row-span-2 h-full" />
            <SiteImage image={images.home_batch_top} label="Project showcase" tone="navy" className="h-full" />
            <SiteImage image={images.home_batch_bottom} label="Certificate day" tone="navy" className="h-full" />
          </div>
        </Container>
      </section>

      {/* 6. Moments from our work */}
      <section>
        <Container className="py-20 lg:py-24">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading
              eyebrow="Moments from our work"
              title="The people and sessions behind Hawk Orbit."
              intro="Photographs from the Founding Batch: classrooms, workshops, presentations and the team that made it happen."
            />
            <ButtonLink href="/gallery" variant="secondary">
              View the full gallery
            </ButtonLink>
          </div>
          <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:grid-rows-2">
            {moments.length > 0
              ? moments.map((photo, index) => (
                  <li key={photo.id} className={index === 0 ? "col-span-2 row-span-2" : ""}>
                    <div className={`overflow-hidden rounded-2xl bg-sky-100 ${index === 0 ? "aspect-square h-full" : "aspect-square"}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={mediaUrl(index === 0 ? photo.image_url : photo.thumb_url) ?? ""}
                        alt={photoAlt(photo)}
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover"
                      />
                    </div>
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

      {/* 7. Impact */}
      <section className="border-y border-navy-900/10 bg-sky-50">
        <Container className="py-20 lg:py-24">
          <SectionHeading eyebrow="Our impact" title="What the Founding Batch achieved." />
          <dl className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {impactStats.map((stat) => (
              <div key={stat.label} className="border-t-2 border-navy-900 pt-5">
                <dd className="font-display text-5xl font-extrabold text-navy-900 sm:text-6xl">{stat.value}</dd>
                <dt className="mt-2 text-ink-muted">{stat.label}</dt>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      {/* Team (shown once members are added in the admin panel) */}
      <TeamSection members={team} />

      {/* 8. Get involved */}
      <section>
        <Container className="py-20 lg:py-24">
          <SectionHeading
            eyebrow="Get involved"
            title="Become a part of Hawk Orbit."
            intro="Whether you want to learn, teach, help or partner with us, there is a place for you."
          />
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {involvement.map((item) => (
              <li key={item.title} className="flex flex-col rounded-2xl border border-navy-900/10 p-7">
                <h3 className="font-display text-lg font-extrabold text-navy-900">{item.title}</h3>
                <p className="mt-3 flex-1 leading-relaxed text-ink-muted">{item.body}</p>
                <Link
                  href="/get-involved"
                  className="mt-6 inline-flex min-h-11 items-center gap-2 font-semibold text-sky-600 hover:text-navy-900"
                >
                  {item.cta} <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* 9. Latest updates */}
      <section className="border-t border-navy-900/10 bg-sand">
        <Container className="py-20 lg:py-24">
          <SectionHeading eyebrow="Latest updates" title="News from Hawk Orbit." />
          <ul className="mt-12 grid gap-6 lg:grid-cols-3">
            {latestUpdates.map((update) => (
              <li key={update.title} className="rounded-2xl bg-paper p-7">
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

      {/* Closing message */}
      <section className="bg-navy-900">
        <Container className="flex flex-col items-start gap-8 py-20 lg:flex-row lg:items-center lg:justify-between">
          <p className="max-w-3xl font-display text-3xl leading-tight font-extrabold text-white sm:text-4xl">
            {site.centralMessage}
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/get-involved" variant="light">
              Join Us
            </ButtonLink>
            <ButtonLink href="/contact" variant="ghostLight">
              Contact
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  );
}
