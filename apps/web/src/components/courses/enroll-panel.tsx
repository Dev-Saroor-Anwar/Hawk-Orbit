"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { buttonClasses, ButtonArrow } from "@/components/button-link";
import { fill } from "@/content";
import { localizePath, type Locale } from "@/i18n/config";
import { ApiError } from "@/lib/admin-api";
import { formatPrice, type CourseDetail, type Progress } from "@/lib/api";
import { payWithRazorpay } from "@/lib/razorpay";
import { studentApi } from "@/lib/student-api";

import type { CourseText } from "./types";

type State =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "not-enrolled" }
  | { kind: "enrolled"; progress: Progress };

/** The join or buy button on a course page. It checks who is signed in, in the browser. */
export function EnrollPanel({ course, locale, t, siteName }: { course: CourseDetail; locale: Locale; t: CourseText; siteName: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const learnPath = localizePath(locale, `/courses/${course.slug}/learn`);
  const coursePath = `/courses/${course.slug}`;
  const paid = course.price_inr > 0;

  useEffect(() => {
    let cancelled = false;
    studentApi
      .status(course.slug)
      .then((result) => {
        if (cancelled) return;
        setState(result.enrolled && result.progress ? { kind: "enrolled", progress: result.progress } : { kind: "not-enrolled" });
      })
      .catch(() => {
        if (!cancelled) setState({ kind: "signed-out" });
      });
    return () => {
      cancelled = true;
    };
  }, [course.slug]);

  function errorText(err: unknown): string {
    if (err instanceof ApiError) return err.status === 0 ? t.errors.network : err.message;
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
    setBusy(t.course.opening);
    setMessage(null);
    try {
      const checkout = await studentApi.checkout(course.slug);
      setBusy(null);
      const result = await payWithRazorpay(checkout, { name: siteName, color: "#03367a" });
      if (!result) {
        setMessage(t.course.paymentCancelled);
        return;
      }
      setBusy(t.course.confirming);
      await studentApi.confirmPayment(course.slug, result);
      router.push(learnPath);
    } catch (err) {
      setBusy(null);
      if (err instanceof ApiError) setMessage(errorText(err));
      else if (err instanceof Error && err.message === "checkout-load-failed") setMessage(t.course.checkoutLoadFailed);
      else setMessage(fill(t.course.paymentFailed, { reason: err instanceof Error ? err.message : "" }));
    }
  }

  const priceLabel = paid ? formatPrice(course.price_inr) : t.free;
  const cannotPay = paid && !course.payments_enabled;

  let action: React.ReactNode;
  if (state.kind === "loading") {
    action = <div aria-hidden="true" className="h-11 w-full animate-pulse rounded-full bg-sky-100" />;
  } else if (state.kind === "enrolled") {
    const { lessons_done: done, lesson_count: total, certificate } = state.progress;
    action = (
      <>
        <Link href={learnPath} className={buttonClasses("primary", "w-full")}>
          {done > 0 ? t.course.continue : t.course.start}
          <ButtonArrow />
        </Link>
        <p className="text-sm text-ink-muted">{fill(t.course.enrolled, { done, total })}</p>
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
      <button type="button" onClick={paid ? buy : join} disabled={busy !== null} className={buttonClasses("primary", "w-full disabled:cursor-wait disabled:opacity-70")}>
        {busy ?? (paid ? fill(t.course.buy, { price: priceLabel }) : t.course.joinFree)}
      </button>
    );
  }

  return (
    <div className="grid gap-4 rounded-3xl bg-white p-6 shadow-panel ring-1 ring-navy-900/10">
      <p className="font-display text-3xl font-extrabold text-navy-900">{priceLabel}</p>
      {action}
      <p role="status" aria-live="polite" className="text-sm text-red-700 empty:hidden">
        {message}
      </p>
      <p className="border-t border-navy-900/10 pt-4 text-sm text-ink-muted">{t.course.certificateNote}</p>
    </div>
  );
}
