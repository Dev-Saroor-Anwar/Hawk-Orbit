"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { buttonClasses } from "@/components/button-link";
import { Field, inputClass } from "@/components/form-parts";
import { fill } from "@/content";
import { localizePath, type Locale } from "@/i18n/config";
import { ApiError } from "@/lib/admin-api";
import { studentApi } from "@/lib/student-api";

import type { CourseText } from "./types";

const linkClass = "inline-flex min-h-11 items-center font-semibold text-sky-600 hover:text-navy-900";

/** The card around each step. Its heading takes focus, so screen readers follow the change. */
function Card({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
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

function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
      {children}
    </p>
  );
}

function errorText(err: unknown, t: CourseText): string {
  if (!(err instanceof ApiError)) return t.errors.general;
  if (err.status === 0) return t.errors.network;
  if (err.status === 429) return t.account.tooMany;
  if (err.status === 503) return t.account.emailUnavailable;
  return t.errors.general;
}

/** Asks for an email address and sends it a link for choosing a new password. */
export function ForgotPassword({
  locale,
  t,
  email,
  onEmail,
  onBack,
}: {
  locale: Locale;
  t: CourseText;
  email: string;
  onEmail: (email: string) => void;
  onBack: () => void;
}) {
  const a = t.account;
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await studentApi.forgotPassword(email.trim(), locale);
      setSent(true);
    } catch (err) {
      setError(errorText(err, t));
    }
    setBusy(false);
  }

  const back = (
    <button type="button" onClick={onBack} className={`mt-4 text-sm ${linkClass}`}>
      ← {a.backToSignIn}
    </button>
  );
  if (sent) {
    return (
      <Card title={a.sentTitle} intro={fill(a.sentBody, { email: email.trim() })}>
        {back}
      </Card>
    );
  }
  return (
    <Card title={a.forgotTitle} intro={a.forgotIntro}>
      <form onSubmit={submit} className="mt-6 grid gap-5">
        <Field id="forgot-email" label={a.email}>
          <input
            id="forgot-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => onEmail(event.target.value)}
            className={inputClass}
          />
        </Field>
        {error ? <ErrorNote>{error}</ErrorNote> : null}
        <button type="submit" disabled={busy} className={buttonClasses("primary", "w-full disabled:cursor-wait disabled:opacity-70")}>
          {busy ? a.sendingLink : a.sendLink}
        </button>
      </form>
      {back}
    </Card>
  );
}

/** The page the emailed link opens. The link's token is after the "#", which browsers keep to themselves. */
export function ResetPassword({ locale, t }: { locale: Locale; t: CourseText }) {
  const a = t.account;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== String(form.get("repeat") ?? "")) {
      setError(a.passwordsDiffer);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await studentApi.resetPassword(window.location.hash.slice(1), password);
      router.replace(localizePath(locale, "/account"));
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) setExpired(true);
      else setError(errorText(err, t));
      setBusy(false);
    }
  }

  if (expired) {
    return (
      <Card title={a.linkExpiredTitle} intro={a.linkExpired}>
        <Link href={`${localizePath(locale, "/account")}?forgot`} className={buttonClasses("primary", "mt-6 w-full")}>
          {a.askAgain}
        </Link>
      </Card>
    );
  }
  return (
    <Card title={a.resetTitle} intro={a.resetIntro}>
      <form onSubmit={submit} className="mt-6 grid gap-5">
        <Field id="new-password" label={a.newPassword}>
          <input
            id="new-password"
            name="password"
            type="password"
            required
            minLength={10}
            maxLength={200}
            autoComplete="new-password"
            aria-describedby="new-password-hint"
            className={inputClass}
          />
          <p id="new-password-hint" className="text-sm text-ink-muted">
            {a.passwordHint}
          </p>
        </Field>
        <Field id="repeat-password" label={a.repeatPassword}>
          <input id="repeat-password" name="repeat" type="password" required autoComplete="new-password" className={inputClass} />
        </Field>
        {error ? <ErrorNote>{error}</ErrorNote> : null}
        <button type="submit" disabled={busy} className={buttonClasses("primary", "w-full disabled:cursor-wait disabled:opacity-70")}>
          {busy ? a.savingPassword : a.savePassword}
        </button>
      </form>
    </Card>
  );
}
