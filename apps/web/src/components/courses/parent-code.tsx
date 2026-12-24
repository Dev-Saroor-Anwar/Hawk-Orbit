"use client";

import { useState, type FormEvent } from "react";

import { buttonClasses } from "@/components/button-link";
import { Field, inputClass } from "@/components/form-parts";
import { fill } from "@/content";
import type { Locale } from "@/i18n/config";
import { ApiError } from "@/lib/admin-api";
import type { ParentCodeNeeded, Student } from "@/lib/api";
import { studentApi } from "@/lib/student-api";

import { AccountCard, accountError, accountLinkClass, ErrorNote } from "./account-card";
import type { CourseText } from "./types";

/** Finishes the sign-up of a student under 18, with the code emailed to their parent. */
export function ParentCode({
  locale,
  t,
  pending,
  onSignedIn,
  onStartAgain,
  onExpired,
}: {
  locale: Locale;
  t: CourseText;
  pending: ParentCodeNeeded;
  onSignedIn: (student: Student) => void;
  /** Back to the sign-up form, to correct the parent's email. */
  onStartAgain: () => void;
  /** This page was open too long, so the student has to sign in again. */
  onExpired: () => void;
}) {
  const a = t.account;
  const [busy, setBusy] = useState<"enter" | "resend" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  function fail(err: unknown) {
    const status = err instanceof ApiError ? err.status : null;
    if (status === 401) return onExpired();
    if (status === 400) setError(a.codeWrong);
    else if (status === 410) setError(a.codeExpired);
    else setError(accountError(err, t));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "");
    setBusy("enter");
    setError(null);
    setResent(false);
    try {
      onSignedIn(await studentApi.enterParentCode(pending.parent_code_token, code));
    } catch (err) {
      fail(err);
      setBusy(null);
    }
  }

  async function resend() {
    setBusy("resend");
    setError(null);
    setResent(false);
    try {
      await studentApi.resendParentCode(pending.parent_code_token, locale);
      setResent(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) setError(a.codeTooMany);
      else fail(err);
    }
    setBusy(null);
  }

  return (
    <AccountCard title={a.codeTitle} intro={fill(a.codeIntro, { email: pending.parent_email })}>
      <form onSubmit={submit} className="mt-6 grid gap-5">
        <Field id="parent-code" label={a.code}>
          <input
            id="parent-code"
            name="code"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={12}
            aria-describedby="parent-code-hint"
            className={`${inputClass} font-mono text-lg tracking-[0.3em]`}
          />
          <p id="parent-code-hint" className="text-sm text-ink-muted">
            {a.codeHint}
          </p>
        </Field>
        {error ? <ErrorNote>{error}</ErrorNote> : null}
        <p role="status" className="text-sm font-semibold text-navy-900 empty:hidden">
          {resent ? a.codeResent : null}
        </p>
        <button type="submit" disabled={busy !== null} className={buttonClasses("primary", "w-full disabled:cursor-wait disabled:opacity-70")}>
          {busy === "enter" ? a.codeChecking : a.codeSubmit}
        </button>
      </form>
      <div className="mt-4 flex flex-wrap gap-x-6 text-sm">
        <button type="button" onClick={resend} disabled={busy !== null} className={`${accountLinkClass} disabled:opacity-60`}>
          {a.codeResend}
        </button>
        <button type="button" onClick={onStartAgain} className={accountLinkClass}>
          {a.codeWrongEmail}
        </button>
      </div>
    </AccountCard>
  );
}
