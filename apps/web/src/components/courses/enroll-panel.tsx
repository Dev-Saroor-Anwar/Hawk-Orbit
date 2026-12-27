"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { buttonClasses, ButtonArrow } from "@/components/button-link";
import { RetryNotice } from "@/components/outage";
import { Bone, Skeleton } from "@/components/skeleton";
import { fill } from "@/content";
import { outageText } from "@/content/outage";
import { localizePath, type Locale } from "@/i18n/config";
import { ApiError, isOutage } from "@/lib/admin-api";
import { formatPrice, formatTimestamp, type Access, type CourseDetail, type Progress } from "@/lib/api";
import { payWithRazorpay } from "@/lib/razorpay";
import { studentApi } from "@/lib/student-api";

import type { CourseText } from "./types";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "signed-out" }
  | { kind: "not-enrolled" }
  | { kind: "enrolled"; progress: Progress; access: Access };

/** The join or buy button on a course page. It checks who is signed in, in the browser. */
export function EnrollPanel({ course, locale, t, siteName }: { course: CourseDetail; locale: Locale; t: CourseText; siteName: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const learnPath = localizePath(locale, `/courses/${course.slug}/learn`);
  const coursePath = `/courses/${course.slug}`;
  const paid = course.price_inr > 0;

  /** Reads whether the student is enrolled, and shows it. */
  const refresh = useCallback(async () => {
    const result = await studentApi.status(course.slug);
    if (result.enrolled && result.progress && result.access) {
      setState({ kind: "enrolled", progress: result.progress, access: result.access });
      return result.access.active;
    }
    setState({ kind: "not-enrolled" });
    return false;
  }, [course.slug]);

  /** Asks Razorpay, through the API, whether an earlier attempt was paid after all. */
  const checkEarlierPayment = useCallback(async () => {
    const check = await studentApi.checkPayment(course.slug);
    if (check.status === "paid") {
      await refresh();
      setMessage(null);
      return true;
    }
    if (check.status === "failed") {
      setMessage(fill(t.course.lastPaymentFailed, { reason: check.failure_reason ?? "" }).replace(":  ", ": "));
    }
    return false;
  }, [course.slug, refresh, t.course.lastPaymentFailed]);

  useEffect(() => {
    let cancelled = false;
    studentApi
      .status(course.slug)
      .then((result) => {
        if (cancelled) return;
        const enrolled = result.enrolled && result.progress && result.access;
        if (enrolled) setState({ kind: "enrolled", progress: result.progress!, access: result.access! });
        else setState({ kind: "not-enrolled" });
        // A purchase or renewal may have been paid without the browser reporting back.
        // That includes renewing early, while access is still on.
        const waiting = !enrolled || !result.access!.active || result.access!.can_renew;
        if (waiting && paid && course.payments_enabled) return checkEarlierPayment().catch(() => false);
      })
      .catch((err) => {
        if (!cancelled) setState({ kind: isOutage(err) ? "error" : "signed-out" });
      });
    return () => {
      cancelled = true;
    };
  }, [course.slug, checkEarlierPayment, paid, course.payments_enabled, attempt]);

  /** After a payment the API couldn't confirm yet, check again for about a minute. */
  async function keepChecking() {
    setMessage(t.course.stillConfirming);
    for (let attempt = 0; attempt < 12; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      try {
        if (await checkEarlierPayment()) {
          router.push(learnPath);
          return;
        }
      } catch {
        // Try again on the next round.
      }
    }
  }

  function errorText(err: unknown): string {
    if (!(err instanceof ApiError)) return t.errors.general;
    if (err.status === 0) return t.errors.network;
    if (err.status === 503) return t.course.paymentUnavailable;
    if (err.status === 429) return t.account.tooMany;
    if (err.status === 400) return t.course.confirmFailed;
    return t.errors.general;
  }

  async function join() {
    setBusy(t.course.joining);
    setMessage(null);
    try {
      await studentApi.enroll(course.slug);
      router.push(learnPath);
    } catch (err) {
      setMessage(errorText(err));
      setBusy(null);
    }
  }

  async function buy() {
    let failed = false;
    setBusy(t.course.opening);
    setMessage(null);
    try {
      const checkout = await studentApi.checkout(course.slug);
      setBusy(null);
      const result = await payWithRazorpay(checkout, {
        name: siteName,
        color: "#03367a",
        returnPath: localizePath(locale, coursePath),
        onFailed: (reason) => {
          failed = true;
          setMessage(fill(t.course.paymentFailed, { reason }));
        },
      });
      if (!result) {
        // After a failed try, the reason stays on the page.
        if (!failed) setMessage(t.course.paymentCancelled);
        return;
      }
      setMessage(null);
      setBusy(t.course.confirming);
      try {
        await studentApi.confirmPayment(course.slug, result);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 409 || err.status === 429 || err.status === 0 || err.status >= 500)) {
          setBusy(null);
          await keepChecking();
          return;
        }
        throw err;
      }
      router.push(learnPath);
    } catch (err) {
      setBusy(null);
      // Already enrolled, for example in another tab: show the course as it stands now.
      if (err instanceof ApiError && err.status === 409) await refresh().catch(() => setMessage(t.errors.network));
      else if (err instanceof Error && err.message === "checkout-load-failed") setMessage(t.course.checkoutLoadFailed);
      else setMessage(errorText(err));
    }
  }

  const priceLabel = paid ? formatPrice(course.price_inr) : t.free;
  const renewalLabel = formatPrice(course.renewal_price_inr);
  const cannotPay = paid && !course.payments_enabled;
  // A renewal price of 0 means renewing is free, so it skips payment.
  const freeRenewal = course.renewal_price_inr === 0;
  const renew = freeRenewal ? join : buy;
  const limited = paid && course.access_months > 0;
  const date = (value: string | null) => (value ? formatTimestamp(value, t.dateLocale) : "");
  const payButtonClasses = buttonClasses("primary", "w-full disabled:cursor-wait disabled:opacity-70");

  let action: React.ReactNode;
  if (state.kind === "loading") {
    action = (
      <Skeleton label={t.account.loading}>
        <Bone className="h-11 w-full rounded-full" />
      </Skeleton>
    );
  } else if (state.kind === "error") {
    action = (
      <RetryNotice
        message={t.errors.network}
        label={outageText[locale].retry}
        onRetry={() => {
          setState({ kind: "loading" });
          setAttempt((number) => number + 1);
        }}
      />
    );
  } else if (state.kind === "enrolled" && !state.access.active) {
    action = (
      <>
        <p className="font-semibold text-navy-900">{fill(t.course.accessEnded, { date: date(state.access.expires_at) })}</p>
        {cannotPay && !freeRenewal ? (
          <Link href={localizePath(locale, "/contact")} className={buttonClasses("secondary", "w-full")}>
            {t.course.contactUs}
          </Link>
        ) : (
          <button type="button" onClick={renew} disabled={busy !== null} className={payButtonClasses}>
            {busy ?? fill(t.course.renew, { price: renewalLabel })}
          </button>
        )}
        <p className="text-sm text-ink-muted">{fill(t.course.renewNote, { months: course.access_months })}</p>
      </>
    );
  } else if (state.kind === "enrolled") {
    const { lessons_done: done, lesson_count: total, certificate } = state.progress;
    const { expires_at: expiresAt, can_renew: canRenew } = state.access;
    action = (
      <>
        <Link href={learnPath} className={buttonClasses("primary", "w-full")}>
          {done > 0 ? t.course.continue : t.course.start}
          <ButtonArrow />
        </Link>
        <p className="text-sm text-ink-muted">{fill(t.course.enrolled, { done, total })}</p>
        {expiresAt ? <p className="text-sm text-ink-muted">{fill(t.course.accessUntil, { date: date(expiresAt) })}</p> : null}
        {canRenew && (freeRenewal || !cannotPay) ? (
          <button type="button" onClick={renew} disabled={busy !== null} className={buttonClasses("secondary", "w-full disabled:cursor-wait disabled:opacity-70")}>
            {busy ?? fill(t.course.renewEarly, { price: renewalLabel })}
          </button>
        ) : null}
        {certificate ? (
          <Link href={localizePath(locale, `/certificates/${certificate.code}`)} className="text-sm font-semibold text-sky-600 hover:text-navy-900">
            {t.account.viewCertificate} →
          </Link>
        ) : null}
      </>
    );
  } else if (cannotPay) {
    action = (
      <>
        <p className="text-ink-muted">{t.course.paymentsSoon}</p>
        <Link href={localizePath(locale, "/contact")} className={buttonClasses("secondary", "w-full")}>
          {t.course.contactUs}
        </Link>
      </>
    );
  } else if (state.kind === "signed-out") {
    action = (
      <>
        <Link href={`${localizePath(locale, "/account")}?next=${encodeURIComponent(coursePath)}`} className={buttonClasses("primary", "w-full")}>
          {paid ? t.course.signInToBuy : t.course.signInToJoin}
          <ButtonArrow />
        </Link>
        <p className="text-sm text-ink-muted">{t.course.signInNote}</p>
      </>
    );
  } else {
    action = (
      <button type="button" onClick={paid ? buy : join} disabled={busy !== null} className={payButtonClasses}>
        {busy ?? (paid ? fill(t.course.buy, { price: priceLabel }) : t.course.joinFree)}
      </button>
    );
  }

  return (
    <div className="grid gap-4 rounded-3xl bg-white p-6 shadow-panel ring-1 ring-navy-900/10">
      <p className="font-display text-3xl font-extrabold text-navy-900">{priceLabel}</p>
      {limited && state.kind !== "enrolled" ? (
        <p className="-mt-2 text-sm text-ink-muted">{fill(t.course.accessTerms, { months: course.access_months, price: renewalLabel })}</p>
      ) : null}
      {action}
      <p role="status" aria-live="polite" className="text-sm text-red-700 empty:hidden">
        {message}
      </p>
      {paid && !cannotPay && (state.kind !== "enrolled" || (state.access.can_renew && !freeRenewal)) ? (
        <p className="text-sm text-ink-muted">
          {state.kind === "enrolled" ? t.course.renewalRefundNote : t.course.refundNote}{" "}
          <Link href={localizePath(locale, "/refund-policy")} className="font-semibold text-sky-600 hover:text-navy-900">
            {t.course.refundLink}
          </Link>
          {" · "}
          <Link href={localizePath(locale, "/terms")} className="font-semibold text-sky-600 hover:text-navy-900">
            {t.course.termsLink}
          </Link>
        </p>
      ) : null}
      <p className="border-t border-navy-900/10 pt-4 text-sm text-ink-muted">{t.course.certificateNote}</p>
    </div>
  );
}
