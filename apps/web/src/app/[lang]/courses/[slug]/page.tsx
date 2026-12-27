import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/container";
import { courseFacts, coursePrice } from "@/components/courses/course-meta";
import { EnrollPanel } from "@/components/courses/enroll-panel";
import { LessonList } from "@/components/courses/lesson-list";
import { JsonLd } from "@/components/json-ld";
import { CoursePageSkeleton } from "@/components/page-skeletons";
import { SectionDivider } from "@/components/section-divider";
import { contentFor, fill } from "@/content";
import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { formatMinutes, mediaUrl } from "@/lib/api";
import { getCourse } from "@/lib/courses";
import { absoluteUrl, breadcrumbJsonLd, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/courses/[slug]">): Promise<Metadata> {
  const locale = await getLocale();
  const { courseSeo, courseText } = contentFor(locale);
  const course = await getCourse((await params).slug);
  if (!course) return { title: courseSeo.course.notFound, robots: { index: false } };
  return pageMetadata({
    locale,
    title: course.title,
    description:
      course.summary.slice(0, 155) ||
      fill(courseSeo.course.description, { title: course.title, count: courseFacts(course, courseText) }),
    path: `/courses/${course.slug}`,
    image: course.cover_url ? { url: mediaUrl(course.cover_url) ?? "", alt: course.title } : undefined,
  });
}

async function CourseDetails({ params }: { params: Promise<{ slug: string }> }) {
  const locale = await getLocale();
  const { courseText: t, site } = contentFor(locale);
  const course = await getCourse((await params).slug);
  if (!course) notFound();

  const path = `/courses/${course.slug}`;
  const facts = [
    { label: t.course.lectures, value: String(course.lesson_count) },
    { label: t.course.length, value: formatMinutes(course.total_minutes, t.units) },
    { label: t.course.level, value: course.level },
    { label: t.course.language, value: course.language },
    { label: t.course.instructor, value: course.instructor },
  ].filter((fact) => fact.value && fact.value !== "0");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.summary || course.description.slice(0, 300) || course.title,
    url: absoluteUrl(localizePath(locale, path)),
    provider: { "@type": "Organization", name: site.name, sameAs: absoluteUrl("/") },
    ...(course.cover_url ? { image: mediaUrl(course.cover_url) } : {}),
    ...(course.language ? { inLanguage: course.language } : {}),
    offers: { "@type": "Offer", category: course.price_inr > 0 ? "Paid" : "Free", price: course.price_inr, priceCurrency: "INR" },
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", ...(course.instructor ? { instructor: { "@type": "Person", name: course.instructor } } : {}) },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumbJsonLd(locale, [{ name: t.course.back, path: "/courses" }, { name: course.title, path }])} />
      <section className="relative overflow-hidden bg-sky-50">
        <Container className="relative grid gap-10 py-12 sm:pb-10 lg:grid-cols-[1fr_22rem] lg:items-center">
          <div>
            <Link href={localizePath(locale, "/courses")} className="text-sm font-semibold text-sky-600 hover:text-navy-900">
              ← {t.course.back}
            </Link>
            {course.category ? (
              <p className="mt-5 text-sm font-semibold tracking-wide text-sky-600 uppercase">{course.category.name}</p>
            ) : null}
            <h1 className="mt-2 max-w-3xl font-display text-4xl leading-tight font-extrabold tracking-tight text-navy-900 sm:text-5xl">
              {course.title}
            </h1>
            {course.summary ? <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">{course.summary}</p> : null}
            <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-4">
              {facts.map((fact) => (
                <div key={fact.label}>
                  <dt className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{fact.label}</dt>
                  <dd className="mt-0.5 font-semibold text-navy-900">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          {course.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(course.cover_url) ?? ""} alt="" className="hidden aspect-[16/9] w-full rounded-2xl object-cover shadow-photo lg:block" />
          ) : null}
        </Container>
      </section>
      <SectionDivider from="bg-sky-50" to="text-paper" shape="arc" />
      <section>
        <Container className="grid gap-10 pt-6 pb-12 sm:pt-8 sm:pb-16 lg:grid-cols-[1fr_22rem] lg:items-start">
          <div className="order-2 grid gap-12 lg:order-1">
            {course.description ? (
              <div>
                <h2 className="font-display text-3xl font-extrabold text-navy-900">{t.course.about}</h2>
                <div className="mt-4 grid max-w-3xl gap-4 text-lg leading-relaxed text-ink-muted">
                  {course.description.split(/\n\s*\n/).map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-line">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>
            ) : null}
            <div>
              <h2 className="font-display text-3xl font-extrabold text-navy-900">{t.course.content}</h2>
              <p className="mt-2 text-ink-muted">{courseFacts(course, t)}</p>
              <div className="mt-6">
                {course.lessons.length > 0 ? <LessonList lessons={course.lessons} t={t} /> : <p className="text-ink-muted">{t.course.noLectures}</p>}
              </div>
            </div>
          </div>
          <aside className="order-1 lg:sticky lg:top-24 lg:order-2" aria-label={coursePrice(course, t)}>
            <EnrollPanel course={course} locale={locale} t={t} siteName={site.name} />
          </aside>
        </Container>
      </section>
    </>
  );
}

export default async function CoursePage({ params }: PageProps<"/[lang]/courses/[slug]">) {
  const { courseText: t } = contentFor(await getLocale());
  return (
    <Suspense fallback={<CoursePageSkeleton label={t.account.loading} />}>
      <CourseDetails params={params} />
    </Suspense>
  );
}
