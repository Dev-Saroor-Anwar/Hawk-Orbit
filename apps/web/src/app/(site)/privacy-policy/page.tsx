import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/container";
import { PageIntro } from "@/components/page-intro";
import {
  type PolicyBlock,
  privacyEffectiveFrom,
  privacyLastUpdated,
  privacySections,
  privacySummary,
} from "@/content/privacy";
import { site } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy Policy",
  description:
    "How Hawk Orbit collects, uses, shares and protects personal data under India's DPDP Act, 2023: what we collect, how long we keep it, your rights and how to contact our Grievance Officer.",
  path: "/privacy-policy",
});

export default function Page() {
  return (
    <>
      <PageIntro
        eyebrow="Privacy Policy"
        title="Your information, handled with care."
        intro="This policy explains what personal data Hawk Orbit collects when you visit our website, apply to join a programme or get in touch, why we need it, who we share it with, how long we keep it and how we protect it. It also sets out your rights under Indian law and how to reach us if you have a question or a concern. We have tried to write it in plain language, so you know exactly what happens to the information you trust us with."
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
                  className="-ml-px flex gap-2 border-l-2 border-transparent py-1.5 pl-4 text-sm text-ink-muted transition-colors hover:border-sky-500 hover:text-navy-900"
                >
                  <span className="text-sky-600 tabular-nums">{sectionNumber(privacySections.length)}</span>
                  Contact and grievances
                </a>
              </li>
            </ol>
          </nav>

          <div className="max-w-3xl">
            <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-ink-muted">
              <div className="flex gap-2">
                <dt className="font-semibold text-navy-900">Effective from</dt>
                <dd>{privacyEffectiveFrom}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="font-semibold text-navy-900">Last updated</dt>
                <dd>{privacyLastUpdated}</dd>
              </div>
            </dl>

            <aside aria-labelledby="privacy-summary" className="mt-6 mb-2 rounded-2xl border border-sky-100 bg-sky-50 p-8 shadow-card">
              <h2 id="privacy-summary" className="font-display text-xl font-extrabold text-navy-900">
                The short version
              </h2>
              <ul className="mt-4 grid gap-3">
                {privacySummary.map((point) => (
                  <li key={point} className="flex gap-3 leading-relaxed text-ink">
                    <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-1 size-4 shrink-0 text-sky-600" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="m4 10.5 4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-sm text-ink-muted">
                This summary is here to help. The full policy below is what applies.
              </p>
            </aside>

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
              <h2 className="flex items-baseline gap-3 font-display text-2xl font-extrabold text-navy-900">
                <span className="text-base font-bold text-sky-600 tabular-nums">{sectionNumber(privacySections.length)}</span>
                Contact and grievances
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-ink-muted">
                To use any of your rights, withdraw your consent, raise a complaint or ask a question about this
                policy, contact our Grievance Officer. Please tell us your name, how you have been in touch with us,
                and what you would like us to do.
              </p>
              <p className="mt-4 text-lg leading-relaxed text-ink-muted">
                Our Grievance Officer is the person in our team responsible for answering questions and complaints
                about personal data. You can write in English or Hindi, and you do not need to use any special form or
                legal language.
              </p>
              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                {site.email ? (
                  <div className="rounded-xl bg-paper p-5 shadow-input">
                    <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Email</dt>
                    <dd className="mt-1">
                      <a href={`mailto:${site.email}`} className="font-semibold text-navy-900 underline decoration-sky-500 underline-offset-4 hover:text-sky-600 break-all">
                        {site.email}
                      </a>
                    </dd>
                  </div>
                ) : null}
                {site.phone ? (
                  <div className="rounded-xl bg-paper p-5 shadow-input">
                    <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Phone</dt>
                    <dd className="mt-1">
                      <a href={site.phoneHref} className="font-semibold text-navy-900 underline decoration-sky-500 underline-offset-4 hover:text-sky-600">
                        {site.phone}
                      </a>
                    </dd>
                  </div>
                ) : null}
              </dl>
              <p className="mt-6 text-lg leading-relaxed text-ink-muted">
                You can also reach us through our{" "}
                <Link href="/contact" className="font-semibold text-navy-900 underline decoration-sky-500 underline-offset-4 hover:text-sky-600">
                  contact page
                </Link>
                . We acknowledge every request, aim to respond within 30 days, and in any case within the time the law
                allows. If you are not satisfied with our response, you can complain to the Data Protection Board of
                India.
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
