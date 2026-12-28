"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState } from "react";

import { languageCookie, localeInfo, locales, localizePath, splitLocale, type Locale } from "@/i18n/config";

type Props = { locale: Locale; label: string };

function GlobeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4.5 text-sky-600 transition-transform duration-300 group-hover:rotate-12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
}

function remember(locale: Locale) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${languageCookie}=${locale}; Path=/; Max-Age=${365 * 24 * 3600}; SameSite=Lax${secure}`;
}

function LanguageLinks({ locale, path, onSwitch }: { locale: Locale; path: string; onSwitch: () => void }) {
  return locales.map((other) => (
    <li key={other}>
      {/* Never preload another language. Next.js 16.5 can't match a preloaded layout in one
          language to a page in another, so it asks for it again without end. */}
      <Link
        href={localizePath(other, path)}
        prefetch={false}
        hrefLang={localeInfo[other].htmlLang}
        lang={localeInfo[other].htmlLang}
        aria-current={other === locale ? "true" : undefined}
        onClick={() => {
          remember(other);
          onSwitch();
        }}
        className="flex min-h-11 items-center justify-between gap-6 rounded-xl px-4 text-base font-medium text-ink transition-colors hover:bg-sky-50 hover:text-navy-900 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-500 aria-[current=true]:font-semibold aria-[current=true]:text-navy-900"
      >
        {localeInfo[other].label}
        {other === locale ? (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4.5 text-sky-600" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12 5 5L20 7" />
          </svg>
        ) : null}
      </Link>
    </li>
  ));
}

function CurrentPageLinks(props: { locale: Locale; onSwitch: () => void }) {
  return <LanguageLinks {...props} path={splitLocale(usePathname()).path} />;
}

/**
 * A menu of the website's languages. Choosing one stays on the same page.
 * The current path is read inside Suspense so pages can still be prerendered;
 * until it is known, the links point to each language's home page.
 */
export function LanguageSwitch({ locale, label }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="relative"
      onBlur={(event) => {
        // Close when the keyboard moves on to something outside the menu.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${localeInfo[locale].label}`}
        onClick={() => setOpen((value) => !value)}
        className="group inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-navy-900/15 bg-paper px-3.5 text-sm font-semibold whitespace-nowrap text-navy-900 shadow-card transition hover:-translate-y-0.5 hover:border-navy-900/40 hover:bg-sky-50 hover:shadow-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 active:translate-y-0 active:scale-[0.97]"
      >
        <GlobeIcon />
        {/* The short name also shows where the full menu row leaves little room. */}
        <span className={`hidden sm:inline lg:hidden ${localeInfo[locale].longMenu ? "2xl:inline" : "xl:inline"}`}>{localeInfo[locale].label}</span>
        <span className={`sm:hidden lg:inline ${localeInfo[locale].longMenu ? "2xl:hidden" : "xl:hidden"}`}>{localeInfo[locale].short}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className={`size-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <ul
        id={id}
        hidden={!open}
        className="absolute top-full right-0 z-50 mt-2 min-w-48 rounded-2xl border border-navy-900/10 bg-paper p-1.5 shadow-card-hover"
      >
        <Suspense fallback={<LanguageLinks locale={locale} path="/" onSwitch={close} />}>
          <CurrentPageLinks locale={locale} onSwitch={close} />
        </Suspense>
      </ul>
    </div>
  );
}
