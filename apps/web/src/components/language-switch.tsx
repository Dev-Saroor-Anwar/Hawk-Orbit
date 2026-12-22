"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { localeInfo, localizePath, splitLocale, type Locale } from "@/i18n/config";

type Props = { locale: Locale; label: string; switchTo: string; className?: string; onSwitch?: () => void };

const classes =
  "group inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full whitespace-nowrap border border-navy-900/15 bg-paper px-3.5 text-sm font-semibold text-navy-900 shadow-card transition hover:-translate-y-0.5 hover:border-navy-900/40 hover:bg-sky-50 hover:shadow-card-hover active:translate-y-0 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500";

function GlobeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4.5 text-sky-600 transition-transform duration-300 group-hover:rotate-12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
}

function SwitchLink({ locale, label, switchTo, className = "", onSwitch, target }: Props & { target: string }) {
  const other: Locale = locale === "en" ? "hi" : "en";
  return (
    // Never preload the other language. On Hindi pages, Next.js 16.5 can't match the
    // preloaded English layout to this page's language, so it asks for it again without end.
    <Link
      href={target}
      prefetch={false}
      hrefLang={localeInfo[other].htmlLang}
      lang={localeInfo[other].htmlLang}
      title={switchTo}
      aria-label={`${label}: ${switchTo}`}
      onClick={onSwitch}
      className={`${classes} ${className}`}
    >
      <GlobeIcon />
      <span className="hidden sm:inline">{localeInfo[other].label}</span>
      <span className="sm:hidden">{localeInfo[other].short}</span>
    </Link>
  );
}

function CurrentPageSwitch(props: Props) {
  const pathname = usePathname();
  const other: Locale = props.locale === "en" ? "hi" : "en";
  return <SwitchLink {...props} target={localizePath(other, splitLocale(pathname).path)} />;
}

/**
 * Switches the website between English and Hindi, staying on the same page.
 * The current path is read inside Suspense so pages can still be prerendered;
 * until it is known, the link points to the other language's home page.
 */
export function LanguageSwitch(props: Props) {
  const other: Locale = props.locale === "en" ? "hi" : "en";
  return (
    <Suspense fallback={<SwitchLink {...props} target={localizePath(other, "/")} />}>
      <CurrentPageSwitch {...props} />
    </Suspense>
  );
}
