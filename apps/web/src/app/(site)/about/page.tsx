import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { Container } from "@/components/container";
import { PageIntro } from "@/components/page-intro";
import { SectionDivider } from "@/components/section-divider";
import { TeamSection } from "@/components/team-section";
import { about, mission, site, vision } from "@/content/site";
import { getTeam } from "@/lib/team";
import { pageMetadata } from "@/lib/seo";

const intro = "Who we are, our story, our mission and vision, and the philosophy behind how we work.";

export const metadata: Metadata = pageMetadata({
  title: "About Us: Our Story, Mission and Vision",
  description:
    "Learn who Hawk Orbit is, why we started, and our mission to make practical education and digital skills reachable for learners who face financial barriers.",
  path: "/about",
});

const eyebrow = "text-sm font-semibold tracking-wide text-sky-600 uppercase";
const heading = "mt-3 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl";

export default async function Page() {
  const team = await getTeam();

  return (
    <>
      <PageIntro eyebrow="About Us" title="Financial circumstances should never be a barrier to education." intro={intro} />

      {/* Who we are and our story */}
      <section>
        <Container className="grid gap-12 py-14 lg:grid-cols-2 lg:gap-16 lg:py-16">
          <div>
            <p className={eyebrow}>Who we are</p>
            <h2 className={heading}>An education initiative built on access.</h2>
            {about.whoWeAre.map((paragraph) => (
              <p key={paragraph} className="mt-5 text-lg leading-relaxed text-ink-muted">
                {paragraph}
              </p>
            ))}
          </div>
          <div className="lg:border-l lg:border-navy-900/10 lg:pl-16">
            <p className={eyebrow}>Our story</p>
            <h2 className={heading}>Why Hawk Orbit started.</h2>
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
            { label: "Our mission", text: mission, accent: "before:bg-sky-500" },
            { label: "Our vision", text: vision, accent: "before:bg-navy-900" },
          ].map((item) => (
            <div
              key={item.label}
              className={`relative overflow-hidden rounded-2xl bg-paper p-8 transition duration-300 before:absolute before:inset-x-0 before:top-0 before:h-1.5 hover:-translate-y-1 hover:shadow-xl hover:shadow-navy-900/10 sm:p-10 ${item.accent}`}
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
          <p className="text-sm font-semibold tracking-wide text-sky-100 uppercase">Our philosophy</p>
          <blockquote className="mt-4 max-w-4xl font-display text-3xl leading-tight font-extrabold sm:text-4xl lg:text-5xl">
            “{about.philosophy.quote}”
          </blockquote>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/80">{about.philosophy.body}</p>
        </Container>
      </section>

      <SectionDivider from="bg-navy-900" to="text-paper" shape="arc" />

      {/* Approach */}
      <section>
        <Container className="py-14 lg:py-16">
          <p className={eyebrow}>Our approach</p>
          <h2 className={heading}>How we work with learners.</h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {about.approach.map((item, index) => (
              <li
                key={item.title}
                className="group rounded-2xl border border-navy-900/10 bg-paper p-7 transition duration-300 hover:-translate-y-1 hover:border-navy-900/25 hover:shadow-xl hover:shadow-navy-900/10"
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

      <TeamSection members={team} eyebrow="Our team" title="Meet the team." className="bg-sky-50/60" />

      <section>
        <Container className="flex flex-col items-start gap-6 py-14 lg:flex-row lg:items-center lg:justify-between lg:py-16">
          <p className="max-w-2xl font-display text-2xl leading-snug font-extrabold text-navy-900 sm:text-3xl">
            {site.centralMessage}
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/our-work" arrow>
              See our work
            </ButtonLink>
            <ButtonLink href="/get-involved" variant="secondary">
              Get involved
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  );
}
