import type { Metadata } from "next";
import Link from "next/link";

import { Container } from "@/components/container";
import { CourseBrowser } from "@/components/courses/course-browser";
import { PageIntro } from "@/components/page-intro";
import { contentFor } from "@/content";
import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { getCourseCategories, getCourses } from "@/lib/courses";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, ...contentFor(locale).courseSeo.list, path: "/courses" });
}

export default async function CoursesPage() {
  const locale = await getLocale();
  const { courseText: t } = contentFor(locale);
  const [courses, categories] = await Promise.all([getCourses(), getCourseCategories()]);

  return (
    <>
      <PageIntro eyebrow={t.list.eyebrow} title={t.list.title} intro={t.list.intro} />
      <section>
        <Container className="py-16 sm:py-20">
          <div className="mb-8 flex justify-end">
            <Link href={localizePath(locale, "/account")} className="inline-flex min-h-11 items-center text-sm font-semibold text-sky-600 hover:text-navy-900">
              {t.list.myLearning} →
            </Link>
          </div>
          {courses.length > 0 ? (
            <CourseBrowser courses={courses} categories={categories} locale={locale} t={t} />
          ) : (
            <div className="rounded-2xl border border-dashed border-navy-900/20 p-12 text-center">
              <h2 className="font-display text-2xl font-extrabold text-navy-900">{t.list.emptyTitle}</h2>
              <p className="mx-auto mt-3 max-w-md text-ink-muted">{t.list.emptyBody}</p>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}
