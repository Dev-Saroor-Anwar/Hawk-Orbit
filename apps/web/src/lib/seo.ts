import type { Metadata } from "next";

import { contentFor } from "@/content";
import { localeInfo, localizePath, locales, type Locale } from "@/i18n/config";

/** The public address of the website. Set NEXT_PUBLIC_SITE_URL in production. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const absoluteUrl = (path: string) => `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;

/** The same page in every language, for hreflang links and the sitemap. */
export function languageAlternates(path: string): Record<string, string> {
  const alternates: Record<string, string> = Object.fromEntries(
    locales.map((locale) => [localeInfo[locale].htmlLang, localizePath(locale, path)]),
  );
  alternates["x-default"] = path;
  return alternates;
}

/**
 * Metadata for one public page: title, description, canonical address and the matching
 * Open Graph and Twitter fields. Child pages replace the parent's openGraph object rather
 * than merging it, so every page sets the whole thing here, share image included.
 */
export function pageMetadata({
  locale,
  title,
  description,
  path,
  image,
}: {
  locale: Locale;
  title?: string;
  description: string;
  path: string;
  image?: { url: string; width?: number; height?: number; alt?: string };
}): Metadata {
  const { site } = contentFor(locale);
  const fullTitle = title ? `${title} | ${site.name}` : `${site.name} | ${site.tagline}`;
  const share = image ?? defaultShareImage(locale);
  const url = localizePath(locale, path);
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: localeInfo[locale].ogLocale,
      alternateLocale: locales.filter((other) => other !== locale).map((other) => localeInfo[other].ogLocale),
      url,
      title: fullTitle,
      description,
      images: [share],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [share.url],
    },
  };
}

/** The generated share image from app/opengraph-image.tsx. */
function defaultShareImage(locale: Locale) {
  const { site } = contentFor(locale);
  return { url: "/opengraph-image", width: 1200, height: 630, alt: `${site.name}: ${site.tagline}` };
}

type JsonLd = Record<string, unknown>;

export const organizationId = `${siteUrl}/#organization`;

/** The organisation and the website, for every public page. */
export function siteJsonLd(locale: Locale): JsonLd {
  const { site, seo } = contentFor(locale);
  const sameAs = site.socials.map((social) => social.href).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        "@id": organizationId,
        name: site.name,
        ...(site.legalName ? { legalName: site.legalName } : {}),
        url: absoluteUrl("/"),
        logo: absoluteUrl("/brand/hawk-orbit-logo.png"),
        description: seo.siteDescription,
        slogan: site.tagline,
        ...(site.email ? { email: site.email } : {}),
        ...(site.phone ? { telephone: site.phone } : {}),
        ...(site.location ? { address: site.location } : {}),
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: site.name,
        url: absoluteUrl(localizePath(locale, "/")),
        inLanguage: locales.map((other) => localeInfo[other].htmlLang),
        publisher: { "@id": organizationId },
      },
    ],
  };
}

/** Breadcrumbs from the home page to the current page. */
export function breadcrumbJsonLd(locale: Locale, items: { name: string; path: string }[]): JsonLd {
  const { seo } = contentFor(locale);
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: seo.breadcrumbHome, path: "/" }, ...items].map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(localizePath(locale, item.path)),
    })),
  };
}

/** The current programme as a course offered by Hawk Orbit. */
export function courseJsonLd(locale: Locale): JsonLd {
  const { foundingBatch, site } = contentFor(locale);
  const hours = foundingBatch.learningHours;
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: foundingBatch.title,
    description: foundingBatch.summary,
    url: absoluteUrl(localizePath(locale, "/our-work#programmes")),
    provider: { "@id": organizationId, "@type": "EducationalOrganization", name: site.name, url: absoluteUrl("/") },
    inLanguage: localeInfo[locale].htmlLang,
    teaches: foundingBatch.topics,
    hasCourseInstance: {
      "@type": "CourseInstance",
      name: foundingBatch.batch,
      ...(hours ? { courseWorkload: `PT${hours}H` } : {}),
    },
  };
}
