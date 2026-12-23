"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import type { Content } from "@/content";
import { localeInfo, localizePath, type Locale } from "@/i18n/config";

import { ButtonLink } from "./button-link";
import { Container } from "./container";
import { LanguageSwitch } from "./language-switch";
import { NavLink } from "./nav-link";

type Props = { locale: Locale; labels: Content["ui"]["header"] & { home: string; account: string }; navLinks: Content["navLinks"] };

export function SiteHeader({ locale, labels, navLinks }: Props) {
  const to = (path: string) => localizePath(locale, path);
  const menuHidden = localeInfo[locale].longMenu ? "xl:hidden" : "lg:hidden";
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Once the page moves, the bar turns see-through with a blur behind it.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    const frame = requestAnimationFrame(onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      data-scrolled={scrolled || undefined}
      className="sticky top-0 z-40 border-b border-transparent bg-paper transition-[background-color,box-shadow,border-color] duration-300 data-scrolled:border-white/40 data-scrolled:bg-white/55 data-scrolled:shadow-lg data-scrolled:shadow-navy-900/5 data-scrolled:backdrop-blur-xl data-scrolled:backdrop-saturate-150"
    >
      <Container className={`flex items-center justify-between gap-6 transition-[height] duration-300 ${scrolled ? "h-15" : "h-18"}`}>
        <Link href={to("/")} className="shrink-0" aria-label={labels.home} onClick={() => setOpen(false)}>
          <Image
            src="/brand/hawk-orbit-logo.png"
            alt="Hawk Orbit"
            width={640}
            height={312}
            preload
            className={`w-auto transition-[height] duration-300 ${scrolled ? "h-8" : "h-10"}`}
          />
        </Link>

        <nav aria-label={labels.mainNav} className={`hidden ${localeInfo[locale].longMenu ? "xl:block" : "lg:block"}`}>
          <ul className="flex items-center gap-1">
            {navLinks.map((link) => (
              <li key={link.href}>
                <NavLink
                  href={to(link.href)}
                  className="relative rounded-full whitespace-nowrap px-2.5 py-2 xl:px-3 text-sm font-medium text-ink-muted transition-colors after:absolute after:inset-x-2.5 xl:after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-sky-500 after:transition-transform after:duration-300 hover:bg-navy-900/5 hover:text-navy-900 hover:after:scale-x-100 active:bg-navy-900/10 aria-[current=page]:text-navy-900 aria-[current=page]:after:scale-x-100"
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitch locale={locale} label={labels.language} />
          <Link
            href={to("/account")}
            aria-label={labels.account}
            title={labels.account}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border max-[359px]:hidden border-navy-900/15 bg-paper text-navy-900 shadow-card transition hover:-translate-y-0.5 hover:border-navy-900/40 hover:bg-sky-50 hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 active:translate-y-0 active:scale-[0.97]"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="8" r="4" />
              <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
            </svg>
          </Link>
          <ButtonLink href={to("/get-involved")} className="whitespace-nowrap max-sm:hidden">
            {labels.joinUs}
          </ButtonLink>
          <button
            type="button"
            className={`inline-flex size-11 items-center justify-center rounded-full text-navy-900 transition hover:bg-navy-900/5 active:scale-95 active:bg-navy-900/10 ${menuHidden}`}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? labels.closeMenu : labels.openMenu}
            onClick={() => setOpen((value) => !value)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
              {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </Container>

      {open ? (
        <nav id="mobile-menu" aria-label={labels.mainNav} className={`border-t border-navy-900/10 bg-paper ${menuHidden}`}>
          <Container className="py-4">
            <ul className="flex flex-col">
              {[...navLinks, { label: labels.account, href: "/account" }].map((link) => (
                <li key={link.href}>
                  <NavLink
                    href={to(link.href)}
                    onClick={() => setOpen(false)}
                    className="flex min-h-12 items-center border-b border-navy-900/5 text-lg font-medium text-ink transition-colors hover:pl-1 hover:text-navy-900 active:bg-sky-50 aria-[current=page]:text-sky-600"
                  >
                    {link.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <ButtonLink href={to("/get-involved")} className="mt-5 w-full">
              {labels.joinUs}
            </ButtonLink>
          </Container>
        </nav>
      ) : null}
    </header>
  );
}
