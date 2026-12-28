"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { ApiError } from "@/lib/admin-api";

import type { CourseText } from "./types";

export const accountLinkClass = "inline-flex min-h-11 items-center font-semibold text-sky-600 hover:text-navy-900";

/** The card around each step. Its heading takes focus, so screen readers follow the change. */
export function AccountCard({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [title]);
  return (
    <div className="mx-auto w-full max-w-md rounded-3xl bg-white p-6 shadow-panel ring-1 ring-navy-900/10 sm:p-8">
      <h1 ref={heading} tabIndex={-1} className="font-display text-3xl font-extrabold text-navy-900 outline-none">
        {title}
      </h1>
      <p className="mt-2 break-words text-ink-muted">{intro}</p>
      {children}
    </div>
  );
}

/** Says that something worked. Screen readers read it out. */
export function DoneNote({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm break-words text-emerald-900">
      {children}
    </p>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
      {children}
    </p>
  );
}

/** The message for a failed account request that needs no wording of its own. */
export function accountError(err: unknown, t: CourseText): string {
  if (!(err instanceof ApiError)) return t.errors.general;
  if (err.status === 0) return t.errors.network;
  if (err.status === 429) return t.account.tooMany;
  if (err.status === 503) return t.account.emailUnavailable;
  if (err.status === 422) return t.account.checkDetails;
  return t.errors.general;
}
