import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/container";
import { PageIntro } from "@/components/page-intro";
import { type PolicyBlock, privacyLastUpdated, privacySections } from "@/content/privacy";
import { site } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "How Hawk Orbit collects, uses and protects the information you share through our application and contact forms, and how to ask us to see or delete it.",
  path: "/privacy-policy",
});

export default function Page() {
  return (
    <>
      <PageIntro
        eyebrow="Privacy Policy"
        title="Your information, handled with care."
        intro={`What we collect, why we collect it and how to reach us about it. Last updated ${privacyLastUpdated}.`}
      />
      <section>
        <Container className="grid gap-12 py-14 lg:grid-cols-[16rem_1fr] lg:py-16">
          <nav aria-label="On this page" className="lg:sticky lg:top-28 lg:self-start">
            <p className="text-sm font-semibold tracking-wide text-sky-600 uppercase">On this page</p>
            <ol className="mt-4 grid gap-1 border-l border-navy-900/10">
              {privacySections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="-ml-px flex gap-2 border-l-2 border-transparent py-1.5 pl-4 text-sm text-ink-muted transition-colors hover:border-sky-500 hover:text-navy-900"
                  >
                    <span className="text-sky-600 tabular-nums">{sectionNumber(index)}</span>
                    {section.title}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="#contact"
                  className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-sm text-ink-muted transition-colors hover:border-sky-500 hover:text-navy-900"
                >
                  Contact us
                </a>
              </li>
            </ol>
          </nav>

          <div className="max-w-3xl">
            {privacySections.map((section, index) => (
              <section key={section.id} id={section.id} className="scroll-mt-28 border-b border-navy-900/10 py-10 first:pt-0">
                <h2 className="flex items-baseline gap-3 font-display text-2xl font-extrabold text-navy-900">
                  <span className="text-base font-bold text-sky-600 tabular-nums">{sectionNumber(index)}</span>
                  {section.title}
                </h2>
                <PolicyBody block={section} />
                {section.subsections?.map((subsection) => (
                  <div key={subsection.title} className="mt-8">
                    <h3 className="font-display text-lg font-bold text-navy-900">{subsection.title}</h3>
                    <PolicyBody block={subsection} />
                  </div>
                ))}
              </section>
            ))}

            <section id="contact" className="mt-10 scroll-mt-28 rounded-2xl bg-sky-50 p-8 shadow-card">
              <h2 className="font-display text-2xl font-extrabold text-navy-900">Contact us about your information</h2>
              <p className="mt-3 text-lg leading-relaxed text-ink-muted">
                To see, correct or delete your information, or with any question about this policy, write to us
                {site.email ? (
                  <>
                    {" "}at{" "}
                    <a href={`mailto:${site.email}`} className="font-semibold text-navy-900 underline decoration-sky-500 underline-offset-4 hover:text-sky-600">
                      {site.email}
                    </a>
                  </>
                ) : null}{" "}
                or through our{" "}
                <Link href="/contact" className="font-semibold text-navy-900 underline decoration-sky-500 underline-offset-4 hover:text-sky-600">
                  contact page
                </Link>
                .
              </p>
            </section>
          </div>
        </Container>
      </section>
    </>
  );
}

function sectionNumber(index: number) {
  return String(index + 1).padStart(2, "0");
}

function PolicyBody({ block }: { block: PolicyBlock }) {
  return (
    <>
      {block.paragraphs?.map((paragraph) => (
        <p key={paragraph} className="mt-4 text-lg leading-relaxed text-ink-muted">
          {paragraph}
        </p>
      ))}
      {block.points ? (
        <ul className="mt-4 grid gap-3">
          {block.points.map((point) => (
            <li key={point} className="flex gap-3 text-lg leading-relaxed text-ink-muted">
              <span aria-hidden="true" className="mt-3 size-1.5 shrink-0 rounded-full bg-sky-500" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
