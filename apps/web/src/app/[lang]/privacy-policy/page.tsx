import type { Metadata } from "next";

import { PolicyPage } from "@/components/policy-page";
import { contentFor } from "@/content";
import { getLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, ...contentFor(locale).seo.pages.privacy, path: "/privacy-policy" });
}

export default async function Page() {
  const { privacyEffectiveFrom, privacyLastUpdated, privacySections, privacySummary, ui } = contentFor(await getLocale());
  return (
    <PolicyPage
      path="/privacy-policy"
      text={ui.privacyPage}
      effectiveFrom={privacyEffectiveFrom}
      lastUpdated={privacyLastUpdated}
      summary={privacySummary}
      sections={privacySections}
    />
  );
}
