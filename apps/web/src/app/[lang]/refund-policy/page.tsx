import type { Metadata } from "next";

import { PolicyPage } from "@/components/policy-page";
import { contentFor } from "@/content";
import { getLocale } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, ...contentFor(locale).seo.pages.refunds, path: "/refund-policy" });
}

export default async function Page() {
  const { refundsEffectiveFrom, refundsLastUpdated, refundsSections, refundsSummary, ui } = contentFor(await getLocale());
  return (
    <PolicyPage
      path="/refund-policy"
      text={ui.refundPage}
      effectiveFrom={refundsEffectiveFrom}
      lastUpdated={refundsLastUpdated}
      summary={refundsSummary}
      sections={refundsSections}
    />
  );
}
