import type { Metadata } from "next";
import { Suspense } from "react";

import { JsonLd } from "@/components/json-ld";
import { PageViewTracker } from "@/components/page-view-tracker";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { contentFor } from "@/content";
import { localeInfo, locales } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { fontVariables } from "@/lib/fonts";
import { siteJsonLd, siteUrl } from "@/lib/seo";

import "../globals.css";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const { site, seo } = contentFor(locale);
  const title = `${site.name} | ${site.tagline}`;
  return {
    metadataBase: new URL(siteUrl),
    title: { default: title, template: `%s | ${site.name}` },
    description: seo.siteDescription,
    applicationName: site.name,
    // The share image comes from app/opengraph-image.tsx.
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: localeInfo[locale].ogLocale,
      title,
      description: seo.siteDescription,
    },
    twitter: { card: "summary_large_image" },
    formatDetection: { telephone: false, email: false, address: false },
    // Proves to Google Search Console that this site is ours. Not a secret.
    verification: { google: "tQH-JmPlQGDgcqYqTKxDyWSxwKbnxWFClPY9iAzvsyU" },
  };
}

/** The root layout of the public website, in the language of the address. */
export default async function SiteLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await getLocale();
  const { courseText, navLinks, ui } = contentFor(locale);

  return (
    <html lang={localeInfo[locale].htmlLang} className={`${fontVariables} site h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <JsonLd data={siteJsonLd(locale)} />
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-navy-900 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {ui.common.skipToContent}
        </a>
        <SiteHeader locale={locale} labels={{ ...ui.header, home: ui.common.homeLabel, account: courseText.list.myLearning }} navLinks={navLinks} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <Suspense>
          <PageViewTracker />
        </Suspense>
      </body>
    </html>
  );
}
