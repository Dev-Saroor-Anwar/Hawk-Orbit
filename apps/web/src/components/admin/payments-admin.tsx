"use client";

import { useEffect, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import { formatPrice, formatTimestamp, type Payment } from "@/lib/api";

export function PaymentsAdmin() {
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .listPayments()
      .then(setPayments)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load payments."));
  }, []);

  const paid = payments?.filter((payment) => payment.status === "paid") ?? [];
  const total = paid.reduce((sum, payment) => sum + payment.amount_inr, 0);

  return (
    <div className="mx-auto grid max-w-6xl gap-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-navy-900">Payments</h1>
        <p className="mt-1 max-w-2xl text-ink-muted">
          Course purchases through Razorpay. &ldquo;Not completed&rdquo; means the student opened checkout but didn&rsquo;t pay. Refunds are made from the Razorpay dashboard.
        </p>
      </div>
      {payments ? (
        <dl className="flex flex-wrap gap-4">
          <div className="min-w-44 rounded-2xl bg-white p-5 ring-1 ring-navy-900/10">
            <dt className="text-sm text-ink-muted">Received</dt>
            <dd className="mt-1 font-display text-3xl font-extrabold text-navy-900">{formatPrice(total)}</dd>
          </div>
          <div className="min-w-44 rounded-2xl bg-white p-5 ring-1 ring-navy-900/10">
            <dt className="text-sm text-ink-muted">Courses sold</dt>
            <dd className="mt-1 font-display text-3xl font-extrabold text-navy-900">{paid.length}</dd>
          </div>
        </dl>
      ) : null}
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
      {payments === null && !error ? <p className="text-ink-muted">Loading…</p> : null}
      {payments?.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-navy-900/20 bg-white p-10 text-center text-ink-muted">
          No payments yet. They appear here when students buy a paid course.
        </div>
      ) : null}
      {payments && payments.length > 0 ? (
        <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-navy-900/10">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-navy-900/10 text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Date</th>
                <th scope="col" className="px-4 py-3 font-semibold">Student</th>
                <th scope="col" className="px-4 py-3 font-semibold">Course</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Amount</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                <th scope="col" className="px-4 py-3 font-semibold">Razorpay payment</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id} className="border-b border-navy-900/5 last:border-0">
                  <td className="px-4 py-3 whitespace-nowrap text-ink-muted">{formatTimestamp(payment.paid_at ?? payment.created_at)}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">{payment.student_name}</p>
                    <a href={`mailto:${payment.student_email}`} className="text-sky-600 hover:text-navy-900">
                      {payment.student_email}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-ink">{payment.course_title}</td>
                  <td className="px-4 py-3 text-right font-medium text-ink tabular-nums">{formatPrice(payment.amount_inr)}</td>
                  <td className="px-4 py-3">
                    {payment.status === "paid" ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">Paid</span>
                    ) : (
                      <span className="rounded-full bg-navy-900/5 px-2.5 py-1 text-xs font-semibold text-ink-muted">Not completed</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-muted">{payment.razorpay_payment_id ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
