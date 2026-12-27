import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Container } from "@/components/container";
import { CertificateActions } from "@/components/courses/certificate-actions";
import { CertificateSheet } from "@/components/courses/certificate-sheet";
import { CertificateSkeleton } from "@/components/page-skeletons";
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

      <CertificateSheet certificate={certificate} issued={issued} url={absoluteUrl(path)} labels={t} siteName={site.name} />

      <CertificateActions fileName={`Hawk-Orbit-certificate-${certificate.code}.pdf`} labels={t} />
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
        <Suspense fallback={<CertificateSkeleton label={courseText.account.loading} />}>
          <CertificateView params={params} />
        </Suspense>
      </Container>
    </section>
  );
}
