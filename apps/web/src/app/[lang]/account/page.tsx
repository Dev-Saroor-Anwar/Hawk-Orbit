import type { Metadata } from "next";
import { Suspense } from "react";

import { Container } from "@/components/container";
import { AccountView } from "@/components/courses/account-view";
import { AccountSkeleton } from "@/components/page-skeletons";
import { contentFor } from "@/content";
import { getLocale } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { courseSeo } = contentFor(await getLocale());
  return { title: courseSeo.account.title, robots: { index: false, follow: false } };
}

export default async function AccountPage() {
  const locale = await getLocale();
  const { courseText: t } = contentFor(locale);
  return (
    <section className="bg-sky-50/60">
      <Container className="py-14 sm:py-20">
        <Suspense fallback={<AccountSkeleton label={t.account.loading} />}>
          <AccountView locale={locale} t={t} />
        </Suspense>
      </Container>
    </section>
  );
}
