import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { Container } from "@/components/container";
import { CertificateActions } from "@/components/courses/certificate-actions";
import { contentFor, fill } from "@/content";
import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { formatTimestamp } from "@/lib/api";
import { getCertificate } from "@/lib/courses";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/certificates/[code]">): Promise<Metadata> {
  const locale = await getLocale();
  const { courseSeo } = contentFor(locale);
  const certificate = await getCertificate((await params).code);
  if (!certificate) return { title: courseSeo.certificate.notFound, robots: { index: false } };
  const values = { name: certificate.student_name, course: certificate.course_title, code: certificate.code };
  return {
    ...pageMetadata({
      locale,
      title: fill(courseSeo.certificate.title, values),
      description: fill(courseSeo.certificate.description, values),
      path: `/certificates/${certificate.code}`,
    }),
    // Shareable by link, but kept out of search results.
    robots: { index: false, follow: true },
  };
}

async function CertificateView({ params }: { params: Promise<{ code: string }> }) {
  const locale = await getLocale();
  const { courseText, site } = contentFor(locale);
  const t = courseText.certificate;
  const certificate = await getCertificate((await params).code);

  if (!certificate) {
    return (
      <div className="mx-auto max-w-lg py-10 text-center">
        <h1 className="font-display text-3xl font-extrabold text-navy-900">{t.notFoundTitle}</h1>
        <p className="mt-3 text-ink-muted">{t.notFoundBody}</p>
      </div>
    );
  }

  const path = localizePath(locale, `/certificates/${certificate.code}`);
  const issued = formatTimestamp(certificate.issued_at, courseText.dateLocale);

  return (
    <div className="grid gap-8">
      <p className="mx-auto flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 print:hidden">
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-current">
          <path d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0Z" />
        </svg>
        {t.verified}
      </p>

      <article
        aria-label={t.heading}
        className="certificate relative mx-auto aspect-[1.414/1] w-full max-w-4xl overflow-hidden rounded-sm bg-white p-[3%] shadow-panel ring-1 ring-navy-900/10 print:max-w-none print:shadow-none print:ring-0"
      >
        <div className="flex h-full flex-col items-center justify-between border-[3px] border-navy-900 p-[5%] text-center outline outline-1 outline-offset-[6px] outline-navy-900/40">
          <Image src="/brand/hawk-orbit-logo.png" alt={site.name} width={640} height={312} className="h-[11%] w-auto" priority />
          <div className="grid gap-[0.6em] text-[clamp(0.55rem,1.6vw,1rem)]">
            <p className="font-display text-[2.4em] leading-none font-extrabold tracking-wide text-navy-900 uppercase">{t.heading}</p>
            <p className="mt-[1em] text-[1.1em] text-ink-muted">{t.certifies}</p>
            <p className="font-display text-[3em] leading-tight font-extrabold text-navy-900">{certificate.student_name}</p>
            <div aria-hidden="true" className="mx-auto h-px w-2/3 bg-navy-900/30" />
            <p className="text-[1.1em] text-ink-muted">{t.completed}</p>
            <p className="font-display text-[1.9em] leading-tight font-extrabold text-sky-600">{certificate.course_title}</p>
          </div>
          <div className="grid w-full grid-cols-3 items-end gap-4 text-[clamp(0.5rem,1.2vw,0.85rem)] text-ink">
            <div className="text-left">
              <p className="text-ink-muted">{t.issuedOn}</p>
              <p className="font-semibold">{issued}</p>
            </div>
            <div>
              <div aria-hidden="true" className="mx-auto h-px w-3/4 bg-navy-900/40" />
              <p className="mt-1 font-semibold text-navy-900">{t.signedFor}</p>
            </div>
            <div className="text-right">
              <p className="text-ink-muted">{t.code}</p>
              <p className="font-mono font-semibold">{certificate.code}</p>
            </div>
          </div>
          <p className="text-[clamp(0.45rem,1vw,0.75rem)] text-ink-muted">
            {t.verify} {absoluteUrl(path).replace(/^https?:\/\//, "")}
          </p>
        </div>
      </article>

      <CertificateActions labels={{ print: t.print, copy: t.copy, copied: t.copied }} />
      {certificate.course_slug ? (
        <p className="text-center print:hidden">
          <Link href={localizePath(locale, `/courses/${certificate.course_slug}`)} className="text-sm font-semibold text-sky-600 hover:text-navy-900">
            {t.viewCourse} →
          </Link>
        </p>
      ) : null}
    </div>
  );
}

export default async function CertificatePage({ params }: PageProps<"/[lang]/certificates/[code]">) {
  const { courseText } = contentFor(await getLocale());
  return (
    <section className="bg-sky-50/60 print:bg-white">
      <Container className="py-12 sm:py-16 print:p-0">
        <Suspense fallback={<p className="text-ink-muted">{courseText.account.loading}</p>}>
          <CertificateView params={params} />
        </Suspense>
      </Container>
    </section>
  );
}
