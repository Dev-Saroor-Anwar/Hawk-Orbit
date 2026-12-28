"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { buttonClasses } from "@/components/button-link";
import { Field, inputClass } from "@/components/form-parts";
import { Outage, RetryNotice } from "@/components/outage";
import { AccountSkeleton, MyCoursesSkeleton } from "@/components/page-skeletons";
import { fill } from "@/content";
import { outageText } from "@/content/outage";
import { localizePath, type Locale } from "@/i18n/config";
import { ApiError, isOutage } from "@/lib/admin-api";
import { formatPrice, formatTimestamp, mediaUrl, type Certificate, type MyCourse, type ParentCodeNeeded, type Payment, type Student } from "@/lib/api";
import { safeNext } from "@/lib/safe-next";
import { studentApi } from "@/lib/student-api";

import { accountError } from "./account-card";
import { ConfirmReminder } from "./confirm-email";
import { ParentCode } from "./parent-code";
import { ForgotPassword } from "./password-reset";
import type { CourseText } from "./types";
import { forgetWatched } from "./watch-record";

function AuthForms({
  locale,
  t,
  startWithForgot,
  onSignedIn,
}: {
  locale: Locale;
  t: CourseText;
  startWithForgot: boolean;
  onSignedIn: (student: Student) => void;
}) {
  const [mode, setMode] = useState<"sign-in" | "sign-up" | "forgot">(startWithForgot ? "forgot" : "sign-in");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const a = t.account;
  const signingUp = mode === "sign-up";
  // Kept between the forms, so nobody has to type their email twice.
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [under18, setUnder18] = useState(false);
  const [pending, setPending] = useState<ParentCodeNeeded | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const parentEmail = under18 ? String(form.get("parent-email") ?? "").trim() : null;
    if (signingUp && parentEmail?.toLowerCase() === email.trim().toLowerCase()) {
      setError(a.parentEmailSame);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = signingUp
        ? await studentApi.signUp({
            name: name.trim(),
            email: email.trim(),
            password,
            under_18: under18,
            parent_email: parentEmail,
            language: locale,
          })
        : await studentApi.signIn(email.trim(), password, locale);
      if (!("parent_code_token" in result)) return onSignedIn(result);
      setPending(result);
    } catch (err) {
      setError(errorText(err));
    }
    setBusy(false);
  }

  function errorText(err: unknown): string {
    const status = err instanceof ApiError ? err.status : null;
    if (status === 401) return a.wrongSignIn;
    if (status === 409) return a.emailTaken;
    if (status === 403) return a.emailAwaitsParent;
    return accountError(err, t);
  }

  if (pending) {
    const leave = (next: "sign-in" | "sign-up", message: string | null = null) => {
      setPending(null);
      setMode(next);
      setUnder18(next === "sign-up");
      setError(message);
    };
    return (
      <ParentCode
        locale={locale}
        t={t}
        pending={pending}
        onSignedIn={onSignedIn}
        onStartAgain={() => leave("sign-up")}
        onExpired={() => leave("sign-in", a.codeSignInAgain)}
      />
    );
  }
  if (mode === "forgot") {
    return <ForgotPassword locale={locale} t={t} email={email} onEmail={setEmail} onBack={() => setMode("sign-in")} />;
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl bg-white p-6 shadow-panel ring-1 ring-navy-900/10 sm:p-8">
      <h1 className="font-display text-3xl font-extrabold text-navy-900">{signingUp ? a.signUpTitle : a.signInTitle}</h1>
      <p className="mt-2 text-ink-muted">{signingUp ? a.signUpIntro : a.signInIntro}</p>
      <form key={mode} onSubmit={submit} className="mt-6 grid gap-5">
        {signingUp ? (
          <Field id="student-name" label={a.name}>
            <input id="student-name" name="name" required maxLength={120} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} aria-describedby="student-name-hint" className={inputClass} />
            <p id="student-name-hint" className="text-sm text-ink-muted">
              {a.nameHint}
            </p>
          </Field>
        ) : null}
        <Field id="student-email" label={a.email}>
          <input id="student-email" name="email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
        </Field>
        <Field id="student-password" label={a.password}>
          <input
            id="student-password"
            name="password"
            type="password"
            required
            minLength={signingUp ? 10 : undefined}
            autoComplete={signingUp ? "new-password" : "current-password"}
            aria-describedby={signingUp ? "student-password-hint" : undefined}
            className={inputClass}
          />
          {signingUp ? (
            <p id="student-password-hint" className="text-sm text-ink-muted">
              {a.passwordHint}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode("forgot");
                setError(null);
              }}
              className="min-h-11 justify-self-start text-sm font-semibold text-sky-600 hover:text-navy-900"
            >
              {a.forgot}
            </button>
          )}
        </Field>
        {signingUp ? (
          <fieldset>
            <legend className="text-sm font-semibold text-navy-900">{a.age}</legend>
            <div className="mt-1 flex flex-wrap gap-x-6">
              {[
                { value: false, label: a.adult },
                { value: true, label: a.under18 },
              ].map((option) => (
                <label key={option.label} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-ink">
                  <input
                    type="radio"
                    name="age"
                    required
                    defaultChecked={option.value && under18}
                    onChange={() => setUnder18(option.value)}
                    className="size-5 accent-navy-900"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}
        {signingUp && under18 ? (
          <Field id="parent-email" label={a.parentEmail}>
            <input
              id="parent-email"
              name="parent-email"
              type="email"
              required
              autoComplete="off"
              aria-describedby="parent-email-hint"
              className={inputClass}
            />
            <p id="parent-email-hint" className="text-sm text-ink-muted">
              {a.parentEmailHint}
            </p>
          </Field>
        ) : null}
        {error ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={busy} className={buttonClasses("primary", "w-full disabled:cursor-wait disabled:opacity-70")}>
          {busy ? (signingUp ? a.signingUp : a.signingIn) : signingUp ? a.signUp : a.signIn}
        </button>
        {signingUp ? (
          <p className="text-sm text-ink-muted">
            {a.privacyBefore}{" "}
            <Link href={localizePath(locale, "/terms")} className="font-semibold text-sky-600 hover:text-navy-900">
              {a.termsLink}
            </Link>{" "}
            {a.privacyBetween}{" "}
            <Link href={localizePath(locale, "/privacy-policy")} className="font-semibold text-sky-600 hover:text-navy-900">
              {a.privacyLink}
            </Link>
            {a.privacyAfter}
          </p>
        ) : null}
      </form>
      <p className="mt-6 border-t border-navy-900/10 pt-5 text-center text-sm text-ink-muted">
        {signingUp ? a.toSignIn : a.toSignUp}{" "}
        <button
          type="button"
          onClick={() => {
            setMode(signingUp ? "sign-in" : "sign-up");
            setUnder18(false);
            setError(null);
          }}
          className="min-h-11 font-semibold text-sky-600 hover:text-navy-900"
        >
          {signingUp ? a.toSignInLink : a.toSignUpLink}
        </button>
      </p>
    </div>
  );
}

function Dashboard({ student, locale, t, onSignedOut }: { student: Student; locale: Locale; t: CourseText; onSignedOut: () => void }) {
  const a = t.account;
  const [courses, setCourses] = useState<MyCourse[] | null>(null);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    Promise.all([studentApi.myCourses(), studentApi.myCertificates(), studentApi.myPayments()])
      .then(([courseList, certificateList, paymentList]) => {
        setCourses(courseList);
        setCertificates(certificateList);
        setPayments(paymentList);
      })
      .catch(() => setError(t.errors.network));
  }, [t.errors.network, attempt]);

  function retry() {
    setError(null);
    setAttempt((number) => number + 1);
  }

  async function signOut() {
    await studentApi.signOut().catch(() => undefined);
    forgetWatched();
    onSignedOut();
  }

  return (
    <div className="grid gap-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl font-extrabold text-navy-900">{fill(a.hello, { name: student.name })}</h1>
        <div className="flex items-center gap-4 text-sm">
          <Link href={localizePath(locale, "/account/profile")} className="inline-flex min-h-11 items-center font-semibold text-sky-600 hover:text-navy-900">
            {t.profile.link}
          </Link>
          <button type="button" onClick={signOut} className="min-h-11 font-semibold text-sky-600 hover:text-navy-900">
            {a.signOut}
          </button>
        </div>
      </div>
      {student.confirm_email ? <ConfirmReminder locale={locale} t={t} email={student.email} /> : null}
      {error ? <RetryNotice message={error} label={outageText[locale].retry} onRetry={retry} /> : null}

      <section aria-labelledby="my-courses">
        <h2 id="my-courses" className="font-display text-2xl font-extrabold text-navy-900">
          {a.myCourses}
        </h2>
        {courses === null && !error ? <MyCoursesSkeleton label={a.loading} /> : null}
        {courses?.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-navy-900/20 p-8 text-center">
            <p className="text-ink-muted">{a.noCourses}</p>
            <Link href={localizePath(locale, "/courses")} className={buttonClasses("primary", "mt-5")}>
              {a.browse}
            </Link>
          </div>
        ) : null}
        {courses && courses.length > 0 ? (
          <ul className="mt-5 grid gap-4 md:grid-cols-2">
            {courses.map(({ course, progress, access }) => {
              const percent = progress.lesson_count ? Math.round((progress.lessons_done / progress.lesson_count) * 100) : 0;
              return (
                <li key={course.id} className="flex gap-4 rounded-2xl bg-white p-4 ring-1 ring-navy-900/10">
                  <div className="hidden aspect-[16/9] w-36 shrink-0 overflow-hidden rounded-xl bg-sky-100 sm:block">
                    {course.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={mediaUrl(course.cover_url) ?? ""} alt="" className="size-full object-cover" />
                    ) : null}
                  </div>
                  <div className="grid min-w-0 flex-1 content-start gap-2">
                    <p className="font-semibold text-ink">{course.title}</p>
                    <div
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={percent}
                      aria-label={course.title}
                      className="h-2 overflow-hidden rounded-full bg-sky-100"
                    >
                      <div className="h-full rounded-full bg-navy-900" style={{ width: `${percent}%` }} />
                    </div>
                    <p className="text-sm text-ink-muted">
                      {progress.completed_at ? a.completed : fill(a.progress, { done: progress.lessons_done, total: progress.lesson_count })}
                    </p>
                    {access.expires_at ? (
                      <p className={`text-sm ${access.active ? "text-ink-muted" : "font-semibold text-amber-800"}`}>
                        {fill(access.active ? a.accessUntil : a.accessEnded, { date: formatTimestamp(access.expires_at, t.dateLocale) })}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-x-5">
                      {access.active ? (
                        <Link href={localizePath(locale, `/courses/${course.slug}/learn`)} className="inline-flex min-h-11 items-center text-sm font-semibold text-sky-600 hover:text-navy-900">
                          {a.continue} →
                        </Link>
                      ) : course.is_published ? (
                        <Link href={localizePath(locale, `/courses/${course.slug}`)} className="inline-flex min-h-11 items-center text-sm font-semibold text-sky-600 hover:text-navy-900">
                          {fill(a.renew, { price: formatPrice(access.renewal_price_inr) })} →
                        </Link>
                      ) : null}
                      {progress.certificate ? (
                        <Link
                          href={localizePath(locale, `/certificates/${progress.certificate.code}`)}
                          className="inline-flex min-h-11 items-center text-sm font-semibold text-sky-600 hover:text-navy-900"
                        >
                          {a.viewCertificate} →
                        </Link>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>

      <section aria-labelledby="my-certificates">
        <h2 id="my-certificates" className="font-display text-2xl font-extrabold text-navy-900">
          {a.myCertificates}
        </h2>
        {courses !== null && certificates.length === 0 ? <p className="mt-4 text-ink-muted">{a.noCertificates}</p> : null}
        {certificates.length > 0 ? (
          <ul className="mt-5 grid gap-3">
            {certificates.map((certificate) => (
              <li key={certificate.code}>
                <Link
                  href={localizePath(locale, `/certificates/${certificate.code}`)}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-navy-900/10 hover:ring-navy-900/40"
                >
                  <span className="font-semibold text-ink">{certificate.course_title}</span>
                  <span className="text-sm text-ink-muted">
                    {formatTimestamp(certificate.issued_at, t.dateLocale)} · <span className="font-mono">{certificate.code}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {payments.length > 0 ? (
        <section aria-labelledby="my-payments">
          <h2 id="my-payments" className="font-display text-2xl font-extrabold text-navy-900">
            {a.payments}
          </h2>
          <ul className="mt-5 grid gap-3">
            {payments.map((payment) => (
              <li key={payment.id}>
                <Link
                  href={localizePath(locale, `/account/receipts/${payment.id}`)}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-navy-900/10 hover:ring-navy-900/40"
                >
                  <span>
                    <span className="block font-semibold text-ink">
                      {payment.kind === "renewal" ? fill(t.receipt.renewal, { course: payment.course_title }) : payment.course_title}
                    </span>
                    <span className="block text-sm text-ink-muted">
                      {formatTimestamp(payment.paid_at ?? payment.created_at, t.dateLocale)} · {payment.receipt_number}
                      {payment.status === "refunded" ? ` · ${a.refunded}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-4">
                    <span className="font-semibold text-navy-900 tabular-nums">{formatPrice(payment.amount_inr)}</span>
                    <span className="text-sm font-semibold text-sky-600">{a.receipt} →</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** Sign in or sign up, then the student's courses and certificates. */
export function AccountView({ locale, t }: { locale: Locale; t: CourseText }) {
  const router = useRouter();
  const params = useSearchParams();
  const [student, setStudent] = useState<Student | null | undefined>(undefined);
  const [down, setDown] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    studentApi
      .me()
      .then(setStudent)
      // Someone who is signed in must not see the sign-in form just because the server is down.
      .catch((err) => (isOutage(err) ? setDown(true) : setStudent(null)));
  }, [attempt]);

  if (down) {
    return (
      <Outage
        locale={locale}
        heading="h1"
        onRetry={() => {
          setDown(false);
          setAttempt((number) => number + 1);
        }}
      />
    );
  }
  if (student === undefined) return <AccountSkeleton label={t.account.loading} />;
  if (student === null) {
    return (
      <AuthForms
        locale={locale}
        t={t}
        startWithForgot={params.has("forgot")}
        onSignedIn={(signedIn) => {
          const next = safeNext(params.get("next"), window.location.origin);
          if (next) router.push(localizePath(locale, next));
          else setStudent(signedIn);
        }}
      />
    );
  }
  return <Dashboard student={student} locale={locale} t={t} onSignedOut={() => setStudent(null)} />;
}
