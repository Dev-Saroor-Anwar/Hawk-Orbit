import type { Metadata } from "next";

import { Container } from "@/components/container";
import { ProfileView } from "@/components/courses/profile-view";
import { contentFor } from "@/content";
import { getLocale } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { courseSeo } = contentFor(await getLocale());
  return { title: courseSeo.account.profileTitle, robots: { index: false, follow: false } };
}

export default async function ProfilePage() {
  const locale = await getLocale();
  return (
    <section className="bg-sky-50/60">
      <Container className="py-14 sm:py-20">
        <ProfileView locale={locale} t={contentFor(locale).courseText} />
      </Container>
    </section>
  );
}
