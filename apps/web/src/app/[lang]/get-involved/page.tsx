import type { Metadata } from "next";

import { ApplyDialog } from "@/components/apply-dialog";
import { Container } from "@/components/container";
import { introPhotos } from "@/components/gallery/intro-photos";
import { PageIntro } from "@/components/page-intro";
import { contentFor } from "@/content";
import { localeInfo } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { getGalleryPhotos } from "@/lib/gallery";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return pageMetadata({ locale, ...contentFor(locale).seo.pages.getInvolved, path: "/get-involved" });
}

const icons: Record<string, string> = {
  student: "M12 3 2 8l10 5 10-5-10-5Zm-6 7.5V15c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5",
  volunteer: "M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10Z",
  mentor: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0",
  partner: "M8 12l3 3 5-6M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0",
};

export default async function Page() {
  const locale = await getLocale();
  const { applicationForms, involvement, site, ui } = contentFor(locale);
  const reference = contentFor("en").applicationForms;
  const t = ui.getInvolved;
  const photos = await getGalleryPhotos();
  return (
    <>
      <PageIntro eyebrow={t.eyebrow} title={t.title} intro={t.intro} aside={introPhotos(photos, ui.gallery.photoFrom, 6)} />
      <section>
        <Container className="pt-6 pb-16 sm:pt-8 sm:pb-20">
          <ul className="grid gap-6 md:grid-cols-2">
            {involvement.map((item) => (
              <li
                key={item.slug}
                id={item.slug}
                className="group scroll-mt-28 rounded-2xl border border-navy-900/10 bg-paper p-8 transition duration-300 target:border-sky-500 target:ring-4 target:ring-sky-100 hover:-translate-y-1 hover:border-navy-900/25 shadow-card hover:shadow-card-hover"
              >
                <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-sky-100 text-navy-900 shadow-card transition-colors duration-300 group-hover:bg-navy-900 group-hover:text-white">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d={icons[item.slug]} />
                  </svg>
                </span>
                <h2 className="mt-5 font-display text-2xl font-extrabold text-navy-900">{item.title}</h2>
                <p className="mt-3 text-lg leading-relaxed text-ink-muted">{item.body}</p>
                <ApplyDialog
                  kind={item.slug}
                  cta={item.cta}
                  form={applicationForms[item.slug]}
                  reference={reference[item.slug]}
                  language={locale === "en" ? "" : localeInfo[locale].name}
                  labels={ui.forms}
                />
              </li>
            ))}
          </ul>
          <p className="mt-10 text-ink-muted">
            {t.notSureBefore}{" "}
            {site.email ? (
              <a href={`mailto:${site.email}`} className="font-semibold text-navy-900 underline decoration-sky-500 underline-offset-4 hover:text-sky-600">
                {site.email}
              </a>
            ) : (
              t.notSureFallback
            )}{" "}
            {t.notSureAfter}
          </p>
        </Container>
      </section>
    </>
  );
}
