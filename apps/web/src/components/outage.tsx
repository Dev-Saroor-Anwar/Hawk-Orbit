"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { outageText } from "@/content/outage";
import type { Locale } from "@/i18n/config";

import { buttonClasses } from "./button-link";

/** Says that something couldn't load, with a button to try again. Used in place of an empty list or a whole page. */
export function Outage({ locale, heading: Heading = "h2", onRetry }: { locale: Locale; heading?: "h1" | "h2"; onRetry?: () => void }) {
  const router = useRouter();
  const [retrying, start] = useTransition();
  const t = outageText[locale];
  return (
    <div role="alert" className="rounded-2xl border border-dashed border-navy-900/20 p-12 text-center">
      <Heading className="font-display text-2xl font-extrabold text-navy-900">{t.title}</Heading>
      <p className="mx-auto mt-3 max-w-md text-ink-muted">{t.body}</p>
      <button
        type="button"
        disabled={retrying}
        onClick={() => start(() => (onRetry ? onRetry() : router.refresh()))}
        className={buttonClasses("primary", "mt-6 disabled:cursor-wait disabled:opacity-70")}
      >
        {retrying ? t.retrying : t.retry}
      </button>
    </div>
  );
}

/** One line saying what went wrong, with a button to try again. For parts of a page. */
export function RetryNotice({ message, label, onRetry }: { message: string; label: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
      {message}
      <button type="button" onClick={onRetry} className="min-h-11 rounded-full border border-red-800/30 bg-white px-5 font-semibold hover:border-red-800">
        {label}
      </button>
    </div>
  );
}
