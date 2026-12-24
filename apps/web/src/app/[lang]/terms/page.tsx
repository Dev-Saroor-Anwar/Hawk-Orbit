import type { Metadata } from "next";

import { PolicyPage } from "@/components/policy-page";
import { contentFor } from "@/content";
import { getLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, ...contentFor(locale).seo.pages.terms, path: "/terms" });
}

export default async function Page() {
  const { termsEffectiveFrom, termsLastUpdated, termsSections, termsSummary, ui } = contentFor(await getLocale());
  return (
    <PolicyPage
      path="/terms"
      text={ui.termsPage}
      effectiveFrom={termsEffectiveFrom}
      lastUpdated={termsLastUpdated}
      summary={termsSummary}
      sections={termsSections}
    />
  );
}
