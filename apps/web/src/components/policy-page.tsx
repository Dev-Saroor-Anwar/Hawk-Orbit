import Link from "next/link";

import { businessName, contentFor, type PolicyBlock, type PolicySection } from "@/content";
import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { siteUrl } from "@/lib/seo";

import { Container } from "./container";
import { PageIntro } from "./page-intro";

type Props = {
  path: "/privacy-policy" | "/terms" | "/refund-policy";
  /** The page's own headings and contact wording, from content/<language>/ui.ts. */
  text: {
    eyebrow: string;
    title: string;
    intro: string;
    contactTitle: string;
    contactIntro: string;
    contactOfficer?: string;
    contactPageAfter?: string;
  };
  effectiveFrom: string;
  lastUpdated: string;
  summary: string[];
  sections: PolicySection[];
};

/** The layout shared by the Privacy Policy, Terms & Conditions and Refund & Cancellation Policy pages. */
export async function PolicyPage({ path, text: t, effectiveFrom, lastUpdated, summary, sections }: Props) {
  const locale = await getLocale();
  const { site, ui } = contentFor(locale);
  const labels = ui.privacyPage;
  const others = [
    { path: "/terms", label: ui.footer.terms },
    { path: "/refund-policy", label: ui.footer.refunds },
    { path: "/privacy-policy", label: ui.footer.privacy },
  ].filter((other) => other.path !== path);
  return (
    <>
      <PageIntro eyebrow={t.eyebrow} title={t.title} intro={t.intro} />
      <section>
        <Container className="grid gap-12 pt-8 pb-14 lg:grid-cols-[16rem_1fr] lg:pb-16">
          <nav aria-label={labels.onThisPage} className="lg:sticky lg:top-28 lg:self-start">
            <p className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{labels.onThisPage}</p>
            <ol className="mt-4 grid gap-1 border-l border-navy-900/10">
              {sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="-ml-px flex gap-2 border-l-2 border-transparent py-1.5 pl-4 text-sm text-ink-muted transition-colors hover:border-sky-500 hover:text-navy-900"
                  >
                    <span className="shrink-0 text-sky-600 tabular-nums">{sectionNumber(index)}</span>
                    {section.title}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="#contact"
                  className="-ml-px flex gap-2 border-l-2 border-transparent py-1.5 pl-4 text-sm text-ink-muted transition-colors hover:border-sky-500 hover:text-navy-900"
                >
                  <span className="shrink-0 text-sky-600 tabular-nums">{sectionNumber(sections.length)}</span>
                  {t.contactTitle}
                </a>
              </li>
            </ol>
          </nav>

          <div className="max-w-3xl">
            <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-ink-muted">
              <div className="flex gap-2">
                <dt className="font-semibold text-navy-900">{labels.effectiveFrom}</dt>
                <dd>{effectiveFrom}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="font-semibold text-navy-900">{labels.lastUpdated}</dt>
                <dd>{lastUpdated}</dd>
              </div>
            </dl>

            <aside aria-labelledby="policy-summary" className="mt-6 mb-2 rounded-2xl border border-sky-100 bg-sky-50 p-8 shadow-card">
              <h2 id="policy-summary" className="font-display text-xl font-extrabold text-navy-900">
                {labels.summaryTitle}
              </h2>
              <ul className="mt-4 grid gap-3">
                {summary.map((point) => (
                  <li key={point} className="flex gap-3 leading-relaxed text-ink">
                    <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-1 size-4 shrink-0 text-sky-600" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="m4 10.5 4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-sm text-ink-muted">
                {labels.summaryNote}
              </p>
            </aside>

            {sections.map((section, index) => (
              <section key={section.id} id={section.id} className="scroll-mt-28 border-b border-navy-900/10 py-10 first:pt-0">
                <h2 className="flex items-baseline gap-3 font-display text-2xl font-extrabold text-navy-900">
                  <span className="shrink-0 text-base font-bold text-sky-600 tabular-nums">{sectionNumber(index)}</span>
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
                <span className="shrink-0 text-base font-bold text-sky-600 tabular-nums">{sectionNumber(sections.length)}</span>
                {t.contactTitle}
              </h2>
              <p className="mt-4 text-lg leading-relaxed text-ink-muted">
                {t.contactIntro}
              </p>
              {t.contactOfficer ? <p className="mt-4 text-lg leading-relaxed text-ink-muted">{t.contactOfficer}</p> : null}
              <dl className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-paper p-5 shadow-input">
                  <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{labels.businessName}</dt>
                  <dd className="mt-1 font-semibold text-navy-900">{businessName(site)}</dd>
                </div>
                <div className="rounded-xl bg-paper p-5 shadow-input">
                  <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{labels.website}</dt>
                  <dd className="mt-1 font-semibold text-navy-900 break-all">{siteUrl}</dd>
                </div>
                {site.email ? (
                  <div className="rounded-xl bg-paper p-5 shadow-input">
                    <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{labels.email}</dt>
                    <dd className="mt-1">
                      <a href={`mailto:${site.email}`} className="font-semibold text-navy-900 underline decoration-sky-500 underline-offset-4 hover:text-sky-600 break-all">
                        {site.email}
                      </a>
                    </dd>
                  </div>
                ) : null}
                {site.phone ? (
                  <div className="rounded-xl bg-paper p-5 shadow-input">
                    <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{labels.phone}</dt>
                    <dd className="mt-1">
                      <a href={site.phoneHref} className="font-semibold text-navy-900 underline decoration-sky-500 underline-offset-4 hover:text-sky-600">
                        {site.phone}
                      </a>
                    </dd>
                  </div>
                ) : null}
                {site.location ? (
                  <div className="rounded-xl bg-paper p-5 shadow-input sm:col-span-2">
                    <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{labels.address}</dt>
                    <dd className="mt-1 font-semibold text-navy-900">{site.location}</dd>
                  </div>
                ) : null}
              </dl>
              <p className="mt-6 text-lg leading-relaxed text-ink-muted">
                {labels.contactPageBefore}{" "}
                <Link href={localizePath(locale, "/contact")} className="font-semibold text-navy-900 underline decoration-sky-500 underline-offset-4 hover:text-sky-600">
                  {labels.contactPageLink}
                </Link>
                {t.contactPageAfter ?? labels.contactPageEnd}
              </p>
            </section>

            <nav aria-label={ui.footer.policies} className="mt-8">
              <ul className="flex flex-wrap gap-x-6 gap-y-1">
                {others.map((other) => (
                  <li key={other.path}>
                    <Link href={localizePath(locale, other.path)} className="inline-flex min-h-11 items-center font-semibold text-sky-600 hover:text-navy-900">
                      {other.label} →
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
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
