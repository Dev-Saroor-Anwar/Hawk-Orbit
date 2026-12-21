import { ButtonLink } from "@/components/button-link";
import { PageIntro } from "@/components/page-intro";
import { Container } from "@/components/container";
import { contentFor } from "@/content";
import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

export default async function NotFound() {
  const locale = await getLocale();
  const t = contentFor(locale).ui.notFound;
  return (
    <>
      <PageIntro eyebrow={t.eyebrow} title={t.title} intro={t.body} />
      <Container className="flex flex-wrap gap-3 pb-20">
        <ButtonLink href={localizePath(locale, "/")} arrow>
          {t.home}
        </ButtonLink>
        <ButtonLink href={localizePath(locale, "/contact")} variant="secondary">
          {t.contact}
        </ButtonLink>
      </Container>
    </>
  );
}
