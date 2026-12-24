import type { Metadata } from "next";
import Link from "next/link";

import { ContactForm } from "@/components/contact-form";
import { Container } from "@/components/container";
import { introPhotos } from "@/components/gallery/intro-photos";
import { PageIntro } from "@/components/page-intro";
import { SocialLinks } from "@/components/social-links";
import { businessName, contentFor } from "@/content";
import { localeInfo, localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { getGalleryPhotos } from "@/lib/gallery";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, ...contentFor(locale).seo.pages.contact, path: "/contact" });
}

const card =
  "rounded-2xl border border-navy-900/10 bg-paper p-6 transition duration-300 hover:-translate-y-1 hover:border-navy-900/25 shadow-card hover:shadow-card-hover";

export default async function Page() {
  const locale = await getLocale();
  const { site, ui } = contentFor(locale);
  const t = ui.contact;
  const photos = await getGalleryPhotos();
  return (
    <>
      <PageIntro eyebrow={t.eyebrow} title={t.title} intro={t.intro} aside={introPhotos(photos, ui.gallery.photoFrom, 9)} />
      <section>
        <Container className="grid gap-10 pt-6 pb-14 sm:pt-8 lg:grid-cols-[1fr_1.5fr] lg:pb-16">
          <div className="grid content-start gap-4">
            <dl className="grid gap-4">
              {site.legalName ? (
                <div className={card}>
                  <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{ui.privacyPage.businessName}</dt>
                  <dd className="mt-2 font-display text-lg font-extrabold text-navy-900">{businessName(site)}</dd>
                </div>
              ) : null}
              {site.email ? (
                <div className={card}>
                  <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{t.email}</dt>
                  <dd className="mt-2">
                    <a href={`mailto:${site.email}`} className="font-display text-lg font-extrabold break-all text-navy-900 hover:text-sky-600">
                      {site.email}
                    </a>
                  </dd>
                </div>
              ) : null}
              {site.phone ? (
                <div className={card}>
                  <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{t.phone}</dt>
                  <dd className="mt-2">
                    <a href={site.phoneHref} className="font-display text-lg font-extrabold text-navy-900 hover:text-sky-600">
                      {site.phone}
                    </a>
                  </dd>
                </div>
              ) : null}
              {site.location ? (
                <div className={card}>
                  <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{ui.privacyPage.location}</dt>
                  <dd className="mt-2 font-display text-lg font-extrabold text-navy-900">{site.location}</dd>
                </div>
              ) : null}
              <div className={card}>
                <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{t.follow}</dt>
                <dd className="mt-3">
                  <SocialLinks />
                </dd>
              </div>
            </dl>
            <div className="rounded-2xl bg-navy-900 p-6 text-white shadow-photo">
              <h2 className="font-display text-lg font-extrabold">{t.joinTitle}</h2>
              <p className="mt-2 text-white/75">
                {t.joinBody}
              </p>
              <Link
                href={localizePath(locale, "/get-involved")}
                className="mt-4 inline-flex items-center gap-2 font-semibold text-sky-100 underline decoration-sky-500 underline-offset-4 hover:text-white"
              >
                {t.joinLink} <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <ContactForm
            labels={ui.forms}
            reference={contentFor("en").ui.forms.contact.topics}
            language={locale === "en" ? "" : localeInfo[locale].name}
            privacyHref={localizePath(locale, "/privacy-policy")}
          />
        </Container>
      </section>
    </>
  );
}
