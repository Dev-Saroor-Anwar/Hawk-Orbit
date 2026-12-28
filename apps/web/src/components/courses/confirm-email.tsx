"use client";

import Link from "next/link";
import { useState } from "react";

import { buttonClasses } from "@/components/button-link";
import { fill } from "@/content";
import { localizePath, type Locale } from "@/i18n/config";
import { ApiError } from "@/lib/admin-api";
import { studentApi } from "@/lib/student-api";

import { AccountCard, accountError, DoneNote, ErrorNote } from "./account-card";
import type { CourseText } from "./types";

/** On the student's page until they confirmed their email address. */
export function ConfirmReminder({ locale, t, email }: { locale: Locale; t: CourseText; email: string }) {
  const p = t.profile;
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setState("sending");
    setError(null);
    try {
      await studentApi.sendConfirmation(locale);
      setState("sent");
    } catch (err) {
      setError(accountError(err, t));
      setState("idle");
    }
  }

  if (state === "sent") return <DoneNote>{fill(p.linkSent, { email })}</DoneNote>;
  return (
    <div className="grid gap-3 rounded-2xl bg-sky-100 p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="flex-[1_1_320px] break-words text-navy-900">{fill(p.confirmAsk, { email })}</p>
        <button type="button" onClick={send} disabled={state === "sending"} className={buttonClasses("secondary", "disabled:cursor-wait disabled:opacity-70")}>
          {state === "sending" ? t.account.sendingLink : p.confirmSend}
        </button>
      </div>
      {error ? <ErrorNote>{error}</ErrorNote> : null}
    </div>
  );
}

/**
 * The page the emailed link opens. It asks for one press, because some mail programs open
 * links by themselves to check them. The token is after the "#", which browsers keep to themselves.
 */
export function ConfirmEmail({ locale, t }: { locale: Locale; t: CourseText }) {
  const p = t.profile;
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      setConfirmed((await studentApi.confirmEmail(window.location.hash.slice(1))).email);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : null;
      if (status === 400) setExpired(true);
      else setError(status === 409 ? p.emailTaken : accountError(err, t));
    }
    setBusy(false);
  }

  const toAccount = (
    <Link href={localizePath(locale, "/account")} className={buttonClasses("primary", "mt-6 w-full")}>
      {p.toAccount}
    </Link>
  );
  if (confirmed) {
    return (
      <AccountCard title={p.confirmedTitle} intro={fill(p.confirmedBody, { email: confirmed })}>
        {toAccount}
      </AccountCard>
    );
  }
  if (expired) {
    return (
      <AccountCard title={t.account.linkExpiredTitle} intro={p.confirmExpired}>
        {toAccount}
      </AccountCard>
    );
  }
  return (
    <AccountCard title={p.confirmTitle} intro={p.confirmIntro}>
      <div className="mt-6 grid gap-5">
        {error ? <ErrorNote>{error}</ErrorNote> : null}
        <button type="button" onClick={confirm} disabled={busy} className={buttonClasses("primary", "w-full disabled:cursor-wait disabled:opacity-70")}>
          {busy ? p.confirming : p.confirmButton}
        </button>
      </div>
    </AccountCard>
  );
}
