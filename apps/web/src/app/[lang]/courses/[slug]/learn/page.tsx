import type { Metadata } from "next";
import { Suspense } from "react";

import { Container } from "@/components/container";
import { CoursePlayer } from "@/components/courses/course-player";
import { PlayerSkeleton } from "@/components/page-skeletons";
import { contentFor, fill } from "@/content";
import { getLocale } from "@/i18n/server";
import { getCourse } from "@/lib/courses";

export async function generateMetadata({ params }: PageProps<"/[lang]/courses/[slug]/learn">): Promise<Metadata> {
  const { courseSeo } = contentFor(await getLocale());
  // Only the name in the browser tab: the player itself says so when the API is down.
  const course = await getCourse((await params).slug).catch(() => null);
  return {
    title: fill(courseSeo.learn.title, { title: course?.title ?? "" }),
    robots: { index: false, follow: false },
  };
}

async function Player({ params }: { params: Promise<{ slug: string }> }) {
  const locale = await getLocale();
  const { slug } = await params;
  return <CoursePlayer slug={slug} locale={locale} t={contentFor(locale).courseText} />;
}

export default async function LearnPage({ params }: PageProps<"/[lang]/courses/[slug]/learn">) {
  const { courseText: t } = contentFor(await getLocale());
  return (
    <Container className="py-10 sm:py-14">
      <Suspense fallback={<PlayerSkeleton label={t.learn.loading} />}>
        <Player params={params} />
      </Suspense>
    </Container>
  );
}
