import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { businessName, contentFor } from "@/content";
import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

import { Container } from "./container";
import { SocialLinks } from "./social-links";

const linkClass =
  "group/link relative inline-flex items-center gap-2 text-white/75 transition-colors hover:text-white active:text-sky-100";

/** A footer link whose underline grows from the left on hover, like the main navigation. */
function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  const underline = (
    <span
      aria-hidden="true"
      className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-sky-500 transition-transform duration-300 group-hover/link:scale-x-100"
    />
  );
  if (/^(mailto:|tel:)/.test(href)) {
    return (
      <a href={href} className={linkClass}>
        {children}
        {underline}
      </a>
    );
  }
  return (
    <Link href={href} className={linkClass}>
      {children}
      {underline}
    </Link>
  );
}

function ColumnTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-sky-100 uppercase">
      <span aria-hidden="true" className="h-0.5 w-5 rounded-full bg-sky-500" />
      {children}
    </h2>
  );
}

export async function SiteFooter() {
  const year = 2026;
  const locale = await getLocale();
  const { courseText, involvement, navLinks, site, ui } = contentFor(locale);
  const t = ui.footer;
  const to = (path: string) => localizePath(locale, path);

  return (
    <footer className="relative overflow-hidden bg-navy-950 text-white">
      {/* A thin brand-blue line across the top, matching the accents used through the site. */}
      <div aria-hidden="true" className="h-1 bg-gradient-to-r from-sky-500 via-sky-300 to-navy-800" />

      <Container className="relative grid gap-x-10 gap-y-10 py-12 text-sm md:grid-cols-2 lg:grid-cols-[1.4fr_1.3fr_1fr_1.2fr] lg:py-16">
        <div className="max-w-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link href={to("/")} aria-label={ui.common.homeLabel} className="inline-block rounded-2xl bg-paper px-4 py-3 transition shadow-photo hover:-translate-y-0.5 hover:shadow-button-hover">
              <Image src="/brand/hawk-orbit-logo.png" alt="Hawk Orbit" width={640} height={312} className="h-10 w-auto" />
            </Link>
            <SocialLinks tone="light" />
          </div>
          <p className="mt-5 font-display text-base leading-snug font-extrabold text-white">{site.centralMessage}</p>
        </div>

        <nav aria-label={t.footerNav}>
          <ColumnTitle>{t.explore}</ColumnTitle>
          <ul className="mt-5 grid grid-flow-col grid-cols-2 grid-rows-4 gap-x-6 gap-y-3">
            {[...navLinks, { label: courseText.list.myLearning, href: "/account" }].map((link) => (
              <li key={link.href}>
                <FooterLink href={to(link.href)}>{link.label}</FooterLink>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <ColumnTitle>{t.getInvolved}</ColumnTitle>
          <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-1 [&:lang(ta)]:grid-cols-1">
            {involvement.map((item) => (
              <li key={item.slug}>
                <FooterLink href={to(`/get-involved#${item.slug}`)}>{item.title}</FooterLink>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <ColumnTitle>{t.contact}</ColumnTitle>
          <ul className="mt-5 grid gap-3">
            {site.email ? (
              <li>
                <FooterLink href={`mailto:${site.email}`}>{site.email}</FooterLink>
              </li>
            ) : null}
            {site.phone ? (
              <li>
                <FooterLink href={site.phoneHref}>{site.phone}</FooterLink>
              </li>
            ) : null}
            {site.location ? <li className="text-white/75">{site.location}</li> : null}
          </ul>
          <Link
            href={to("/contact")}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-navy-900 shadow-photo transition hover:-translate-y-0.5 hover:bg-sky-50 hover:shadow-button-hover active:translate-y-0 active:scale-[0.97]"
          >
            {t.sendMessage} <span aria-hidden="true">→</span>
          </Link>
        </div>
      </Container>

      <div className="relative border-t border-white/10">
        <Container className="flex flex-col gap-3 py-5 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {businessName(site)}. {t.rights}</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            <li>
              <FooterLink href={to("/privacy-policy")}>{t.privacy}</FooterLink>
            </li>
            <li>
              <FooterLink href={to("/terms")}>{t.terms}</FooterLink>
            </li>
            <li>
              <FooterLink href={to("/refund-policy")}>{t.refunds}</FooterLink>
            </li>
            <li>
              <FooterLink href={to("/refund-policy#delivery")}>{t.shipping}</FooterLink>
            </li>
            <li>
              <FooterLink href={to("/contact")}>{t.contact}</FooterLink>
            </li>
          </ul>
        </Container>
      </div>
    </footer>
  );
}
