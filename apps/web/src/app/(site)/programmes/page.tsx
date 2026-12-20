import type { Metadata } from "next";

import { ButtonLink } from "@/components/button-link";
import { Container } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { PageIntro } from "@/components/page-intro";
import { foundingBatch } from "@/content/site";
import { breadcrumbJsonLd, courseJsonLd, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Programmes: Digital Skills Foundation Programme",
  description:
    "The Digital Skills Foundation Programme: practical sessions in social media marketing, graphic design, video editing, personal branding and freelancing.",
  path: "/programmes",
});

export default function Page() {
  return (
    <>
      <JsonLd data={courseJsonLd()} />
      <JsonLd data={breadcrumbJsonLd([{ name: "Programmes", path: "/programmes" }])} />
      <PageIntro
        eyebrow="Programmes"
        title="Practical programmes built around real skills."
        intro="Starting with the Digital Skills Foundation Programme for the Founding Batch 2026."
      />
      <section>
        <Container className="grid gap-12 py-16 sm:py-20 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{foundingBatch.batch}</p>
            <h2 className="mt-3 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">{foundingBatch.title}</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-muted">{foundingBatch.summary}</p>
            <h3 className="mt-10 font-display text-xl font-extrabold text-navy-900">What learners cover</h3>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {foundingBatch.topics.map((topic, index) => (
                <li
                  key={topic}
                  className="flex items-center gap-3 rounded-xl border border-navy-900/10 bg-paper p-4 transition duration-300 hover:-translate-y-0.5 hover:border-sky-500 hover:shadow-md"
                >
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-100 font-display text-sm font-extrabold text-navy-900">
                    {index + 1}
                  </span>
                  <span className="font-medium text-ink">{topic}</span>
                </li>
              ))}
            </ul>
            <div className="mt-10 flex flex-wrap gap-3">
              <ButtonLink href="/get-involved#student" arrow>
                Apply to learn
              </ButtonLink>
              <ButtonLink href="/gallery" variant="secondary">
                See photos from the batch
              </ButtonLink>
            </div>
          </div>
          <dl className="grid content-start grid-cols-2 gap-4">
            {foundingBatch.facts.map((fact) => (
              <div key={fact.label} className="rounded-2xl bg-navy-900 p-6 text-white transition-transform duration-300 hover:-translate-y-1">
                <dt className="text-sm text-white/70">{fact.label}</dt>
                <dd className="mt-2 font-display text-5xl font-extrabold">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>
    </>
  );
}
