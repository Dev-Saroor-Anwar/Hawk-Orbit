import type { Metadata } from "next";

import { foundingBatch, site } from "@/content/site";

/** The public address of the website. Set NEXT_PUBLIC_SITE_URL in production. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const absoluteUrl = (path: string) => `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;

/** Search-result length description of the whole site (under 160 characters). */
export const siteDescription =
  "Hawk Orbit makes practical education and digital skills accessible to learners who face financial barriers, through hands-on programmes and mentorship.";

/**
 * Metadata for one public page: title, description, canonical address and the matching
 * Open Graph and Twitter fields. Child pages replace the parent's openGraph object rather
 * than merging it, so every page sets the whole thing here, share image included.
 */
export function pageMetadata({
  title,
  description,
  path,
  image,
}: {
  title?: string;
  description: string;
  path: string;
  image?: { url: string; width?: number; height?: number; alt?: string };
}): Metadata {
  const fullTitle = title ? `${title} | ${site.name}` : `${site.name} | ${site.tagline}`;
  const share = image ?? defaultShareImage;
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: "en_IN",
      url: path,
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
const defaultShareImage = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: `${site.name}: ${site.tagline}`,
};

type JsonLd = Record<string, unknown>;

export const organizationId = `${siteUrl}/#organization`;

/** The organisation and the website, for every public page. */
export function siteJsonLd(): JsonLd {
  const sameAs = site.socials.map((social) => social.href).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "EducationalOrganization",
        "@id": organizationId,
        name: site.name,
        url: absoluteUrl("/"),
        logo: absoluteUrl("/brand/hawk-orbit-logo.png"),
        description: siteDescription,
        slogan: site.tagline,
        ...(site.email ? { email: site.email } : {}),
        ...(site.phone ? { telephone: site.phone } : {}),
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: site.name,
        url: absoluteUrl("/"),
        inLanguage: "en-IN",
        publisher: { "@id": organizationId },
      },
    ],
  };
}

/** Breadcrumbs from the home page to the current page. */
export function breadcrumbJsonLd(items: { name: string; path: string }[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** The current programme as a course offered by Hawk Orbit. */
export function courseJsonLd(): JsonLd {
  const hours = foundingBatch.facts.find((fact) => fact.label === "Learning hours")?.value;
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: foundingBatch.title,
    description: foundingBatch.summary,
    url: absoluteUrl("/our-work#programmes"),
    provider: { "@id": organizationId, "@type": "EducationalOrganization", name: site.name, url: absoluteUrl("/") },
    inLanguage: "en-IN",
    teaches: foundingBatch.topics,
    hasCourseInstance: {
      "@type": "CourseInstance",
      name: foundingBatch.batch,
      ...(hours ? { courseWorkload: `PT${hours}H` } : {}),
    },
  };
}
