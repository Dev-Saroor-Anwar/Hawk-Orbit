import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { involvement, navLinks, site } from "@/content/site";

import { Container } from "./container";
import { FloatingDots } from "./floating-dots";
import { LogoWatermark } from "./logo-watermark";
import { OrbitRings } from "./orbit-rings";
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
    <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-sky-100 uppercase">
      <span aria-hidden="true" className="h-0.5 w-5 rounded-full bg-sky-500" />
      {children}
    </h2>
  );
}

export function SiteFooter() {
  const year = 2026;

  return (
    <footer className="relative overflow-hidden bg-navy-950 text-white">
      {/* A thin brand-blue line across the top, matching the accents used through the site. */}
      <div aria-hidden="true" className="h-1 bg-gradient-to-r from-sky-500 via-sky-300 to-navy-800" />
      <OrbitRings tone="light" className="-right-56 -bottom-72 size-[42rem]" />
      <LogoWatermark on="dark" className="right-[22%] -bottom-28 hidden w-[30rem] lg:block" />
      <FloatingDots on="dark" />

      <Container className="relative grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.2fr] lg:py-20">
        <div className="max-w-sm">
          <Link href="/" aria-label="Hawk Orbit home" className="inline-block rounded-2xl bg-paper px-4 py-3 transition shadow-photo hover:-translate-y-0.5 hover:shadow-button-hover">
            <Image src="/brand/hawk-orbit-logo.png" alt="Hawk Orbit" width={640} height={312} className="h-10 w-auto" />
          </Link>
          <p className="mt-6 font-display text-xl leading-snug font-extrabold text-white">{site.centralMessage}</p>
          <SocialLinks tone="light" className="mt-6" />
        </div>

        <nav aria-label="Footer">
          <ColumnTitle>Explore</ColumnTitle>
          <ul className="mt-5 grid gap-3">
            {navLinks.map((link) => (
              <li key={link.href}>
                <FooterLink href={link.href}>{link.label}</FooterLink>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <ColumnTitle>Get involved</ColumnTitle>
          <ul className="mt-5 grid gap-3">
            {involvement.map((item) => (
              <li key={item.slug}>
                <FooterLink href={`/get-involved#${item.slug}`}>{item.title}</FooterLink>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <ColumnTitle>Contact</ColumnTitle>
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
            href="/contact"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-navy-900 shadow-photo transition hover:-translate-y-0.5 hover:bg-sky-50 hover:shadow-button-hover active:translate-y-0 active:scale-[0.97]"
          >
            Send us a message <span aria-hidden="true">→</span>
          </Link>
        </div>
      </Container>

      <div className="relative border-t border-white/10">
        <Container className="flex flex-col gap-3 py-6 text-sm text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} Hawk Orbit. All rights reserved.</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            <li>
              <FooterLink href="/privacy-policy">Privacy Policy</FooterLink>
            </li>
            <li>
              <FooterLink href="/contact">Contact</FooterLink>
            </li>
          </ul>
        </Container>
      </div>
    </footer>
  );
}
