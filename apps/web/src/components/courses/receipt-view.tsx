"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { buttonClasses } from "@/components/button-link";
import { Outage } from "@/components/outage";
import { ReceiptSkeleton } from "@/components/page-skeletons";
import { fill } from "@/content";
import { localizePath, type Locale } from "@/i18n/config";
import { ApiError } from "@/lib/admin-api";
import { formatPrice, formatTimestamp, type Payment } from "@/lib/api";
import { studentApi } from "@/lib/student-api";

import type { CourseText } from "./types";

/** A buyer's receipt for one course purchase, ready to print. */
export function ReceiptView({ id, locale, t, site }: { id: number; locale: Locale; t: CourseText; site: { name: string; email: string } }) {
  const r = t.receipt;
  const [payment, setPayment] = useState<Payment | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [down, setDown] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    studentApi
      .receipt(id)
      .then(setPayment)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setSignedOut(true);
          setProblem(r.signIn);
        } else if (err instanceof ApiError && err.status === 404) setProblem(r.notFound);
        else setDown(true);
      });
  }, [id, attempt, r.signIn, r.notFound]);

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

  if (problem) {
    return (
      <div className="mx-auto grid max-w-md justify-items-center gap-5 py-10 text-center">
        <p className="text-lg text-ink-muted">{problem}</p>
        <Link
          href={signedOut ? `${localizePath(locale, "/account")}?next=${encodeURIComponent(`/account/receipts/${id}`)}` : localizePath(locale, "/account")}
          className={buttonClasses("primary")}
        >
          {signedOut ? t.account.signIn : r.back}
        </Link>
      </div>
    );
  }
  if (!payment) return <ReceiptSkeleton label={r.loading} />;

  const method = payment.method ? (r.methods as Record<string, string>)[payment.method] ?? payment.method : null;
  const rows: [string, string][] = [
    [r.number, payment.receipt_number],
    [r.date, formatTimestamp(payment.paid_at ?? payment.created_at, t.dateLocale)],
    [r.paidBy, `${payment.student_name} (${payment.student_email})`],
    [r.course, payment.kind === "renewal" ? fill(r.renewal, { course: payment.course_title }) : payment.course_title],
    ...(method ? ([[r.method, method]] as [string, string][]) : []),
    ...(payment.razorpay_payment_id ? ([[r.paymentId, payment.razorpay_payment_id]] as [string, string][]) : []),
    [
      r.status,
      payment.status === "refunded" && payment.refunded_at
        ? fill(r.refundedOn, { date: formatTimestamp(payment.refunded_at, t.dateLocale) })
        : payment.refunded_inr > 0
          ? `${r.paid} · ${t.account.refunded}: ${formatPrice(payment.refunded_inr)}`
          : r.paid,
    ],
  ];

  return (
    <div className="grid gap-6">
      <Link href={localizePath(locale, "/account")} className="text-sm font-semibold text-sky-600 hover:text-navy-900 print:hidden">
        ← {r.back}
      </Link>
      <article className="printable mx-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-panel ring-1 ring-navy-900/10 sm:p-10 print:max-w-none print:shadow-none print:ring-0">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-navy-900/10 pb-6">
          <Image src="/brand/hawk-orbit-logo.png" alt={site.name} width={640} height={312} className="h-12 w-auto" />
          <div className="text-right">
            <h1 className="font-display text-2xl font-extrabold text-navy-900">{r.title}</h1>
            <p className="text-sm text-ink-muted">{site.email}</p>
          </div>
        </div>
        <dl className="divide-y divide-navy-900/10">
          {rows.map(([label, value]) => (
            <div key={label} className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr]">
              <dt className="text-sm text-ink-muted">{label}</dt>
              <dd className="font-medium break-words text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-2 flex items-baseline justify-between rounded-xl bg-sky-50 px-5 py-4">
          <span className="font-semibold text-navy-900">{r.amount}</span>
          <span className="font-display text-3xl font-extrabold text-navy-900 tabular-nums">{formatPrice(payment.amount_inr)}</span>
        </div>
        <p className="mt-6 text-center text-sm text-ink-muted">{r.thanks}</p>
      </article>
      <div className="flex justify-center print:hidden">
        <button type="button" onClick={() => window.print()} className={buttonClasses("primary")}>
          {r.print}
        </button>
      </div>
    </div>
  );
}
