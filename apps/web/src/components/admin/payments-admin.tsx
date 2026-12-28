"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { adminApi, PAGE_SIZE, type PaymentFilters } from "@/lib/admin-api";
import { formatPrice, formatTimestamp, type Course, type Payment, type PaymentSettings, type PaymentSummary } from "@/lib/api";

import { ExportButton } from "./export-button";
import { LoadError, StatsSkeleton, TableSkeleton } from "./loading";
import { DangerButton, inputClass, Pager, SecondaryButton } from "./ui";

const statusLabel: Record<Payment["status"], string> = {
  paid: "Paid",
  refunded: "Refunded",
  failed: "Failed",
  created: "Not completed",
};

const statusStyle: Record<Payment["status"], string> = {
  paid: "bg-emerald-100 text-emerald-800",
  refunded: "bg-amber-100 text-amber-900",
  failed: "bg-red-100 text-red-800",
  created: "bg-navy-900/5 text-ink-muted",
};

const methodLabel: Record<string, string> = { upi: "UPI", card: "Card", netbanking: "Net banking", wallet: "Wallet", emi: "EMI", paylater: "Pay later" };

function SetupBanner({ settings }: { settings: PaymentSettings }) {
  if (settings.mode === "off") {
    return (
      <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
        <p className="font-semibold">Online payment is off.</p>
        <p className="mt-1 text-sm">
          Paid courses show &ldquo;contact us&rdquo; instead of a Buy button. To switch it on, add <code>RAZORPAY_KEY_ID</code> and{" "}
          <code>RAZORPAY_KEY_SECRET</code> to the API&rsquo;s <code>.env</code> file and restart it.
        </p>
      </div>
    );
  }
  return (
    <div
      role="status"
      className={`flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl p-5 ${settings.mode === "test" ? "border border-sky-300 bg-sky-50 text-navy-900" : "border border-emerald-300 bg-emerald-50 text-emerald-950"}`}
    >
      <p className="font-semibold">
        {settings.mode === "test" ? "Test mode: no real money moves." : "Live mode: payments are real."}
      </p>
      <p className="text-sm">Key {settings.key_id_hint}</p>
      <p className="text-sm">
        {settings.webhook_configured
          ? "Webhook set up."
          : "Webhook not set up yet. Payments still work; the webhook is a backup for buyers who close the tab."}
      </p>
    </div>
  );
}

function RefundControls({ payment, onDone }: { payment: Payment; onDone: (updated: Payment, notice: string) => void }) {
  const [open, setOpen] = useState(false);
  const [removeAccess, setRemoveAccess] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Some of it may have been returned already, in the Razorpay dashboard.
  const left = payment.amount_inr - payment.refunded_inr;

  async function refund() {
    setBusy(true);
    setError(null);
    try {
      const updated = await adminApi.refundPayment(payment.id, removeAccess);
      onDone(updated, `Refunded ${formatPrice(left)} to ${payment.student_name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not refund.");
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <SecondaryButton type="button" onClick={() => setOpen(true)} aria-label={`Refund ${payment.student_name}`}>
        Refund…
      </SecondaryButton>
    );
  }
  return (
    <div className="grid gap-2 rounded-xl bg-red-50 p-3 text-left">
      <p className="text-sm font-semibold text-ink">
        Refund {formatPrice(left)} to {payment.student_name}? This can&rsquo;t be undone.
      </p>
      <label hidden={payment.student_id === null} className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={removeAccess} onChange={(event) => setRemoveAccess(event.target.checked)} className="size-4 accent-navy-900" />
        {payment.kind === "renewal" ? "Also end the renewed access now" : "Also remove their access to the course"}
      </label>
      <div className="flex flex-wrap gap-2">
        <DangerButton type="button" onClick={refund} disabled={busy}>
          {busy ? "Refunding…" : payment.refunded_inr > 0 ? "Refund the rest" : "Refund in full"}
        </DangerButton>
        <SecondaryButton type="button" onClick={() => setOpen(false)}>
          Cancel
        </SecondaryButton>
      </div>
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}

export function PaymentsAdmin() {
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [summary, setSummary] = useState<PaymentSummary | null>(null);
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [filters, setAllFilters] = useState<PaymentFilters>({});
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [turning, setTurning] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([adminApi.listPayments(filters, page), adminApi.paymentSummary()])
      .then(([list, totals]) => {
        if (cancelled) return;
        setPayments(list.items);
        setTotal(list.total);
        setSummary(totals);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load payments.");
      })
      .finally(() => {
        if (!cancelled) setTurning(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters, page, attempt]);

  /** New filters start again from the first page. */
  function setFilters(change: (current: PaymentFilters) => PaymentFilters) {
    setAllFilters(change);
    setPage(0);
  }

  useEffect(() => {
    adminApi.paymentSettings().then(setSettings).catch(() => undefined);
    adminApi.listCourses().then(setCourses).catch(() => undefined);
  }, []);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setFilters((current) => ({ ...current, q: String(form.get("q") ?? "") }));
  }

  const paidCourses = courses.filter((course) => course.price_inr > 0);

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-navy-900">Payments</h1>
        <p className="mt-1 max-w-2xl text-ink-muted">
          Course purchases through Razorpay. Buyers are enrolled as soon as Razorpay confirms the money, and they get a receipt by email and in their account.
        </p>
      </div>

      {settings ? <SetupBanner settings={settings} /> : null}

      {summary ? (
        <dl className="flex flex-wrap gap-4">
          {[
            ["Received", formatPrice(summary.received_inr)],
            ["Courses sold", String(summary.paid_count)],
            ["Refunded", `${formatPrice(summary.refunded_inr)} (${summary.refunded_count})`],
          ].map(([label, value]) => (
            <div key={label} className="min-w-44 rounded-2xl bg-white p-5 ring-1 ring-navy-900/10">
              <dt className="text-sm text-ink-muted">{label}</dt>
              <dd className="mt-1 font-display text-3xl font-extrabold text-navy-900 tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      ) : !error ? (
        <StatsSkeleton label="Loading totals…" />
      ) : null}

      <div className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 ring-1 ring-navy-900/10">
        <div className="grid gap-1.5">
          <label htmlFor="filter-status" className="text-sm font-semibold text-ink">Status</label>
          <select
            id="filter-status"
            value={filters.status ?? ""}
            onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value || undefined }))}
            className={inputClass}
          >
            <option value="">All</option>
            <option value="paid">Paid</option>
            <option value="refunded">Refunded</option>
            <option value="failed">Failed</option>
            <option value="created">Not completed</option>
          </select>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor="filter-course" className="text-sm font-semibold text-ink">Course</label>
          <select
            id="filter-course"
            value={filters.courseId ?? ""}
            onChange={(event) => setFilters((current) => ({ ...current, courseId: Number(event.target.value) || undefined }))}
            className={inputClass}
          >
            <option value="">All courses</option>
            {paidCourses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>
        <form onSubmit={applySearch} role="search" className="grid flex-[1_1_220px] gap-1.5">
          <label htmlFor="filter-q" className="text-sm font-semibold text-ink">Search</label>
          <input id="filter-q" name="q" type="search" placeholder="Name, email or Razorpay ID, then Enter" className={inputClass} />
        </form>
        <ExportButton filters={filters} />
      </div>

      <p aria-live="polite" className="text-sm text-emerald-800 empty:hidden">
        {notice}
      </p>
      {error ? (
        <LoadError
          message={error}
          onRetry={() => {
            setError(null);
            setAttempt((number) => number + 1);
          }}
        />
      ) : null}
      {payments === null && !error ? <TableSkeleton label="Loading payments…" columns={7} minWidth="min-w-[900px]" /> : null}
      {payments?.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-navy-900/20 bg-white p-10 text-center text-ink-muted">
          {filters.status || filters.courseId || filters.q ? "No payments match these filters." : "No payments yet. They appear here when students buy a paid course."}
        </div>
      ) : null}
      {payments && payments.length > 0 ? (
        <div className="relative overflow-x-auto rounded-2xl bg-white ring-1 ring-navy-900/10">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-navy-900/10 text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Date</th>
                <th scope="col" className="px-4 py-3 font-semibold">Student</th>
                <th scope="col" className="px-4 py-3 font-semibold">Course</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Amount</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                <th scope="col" className="px-4 py-3 font-semibold">Razorpay</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id} className="border-b border-navy-900/5 align-top last:border-0">
                  <td className="px-4 py-3 whitespace-nowrap text-ink-muted">
                    {formatTimestamp(payment.paid_at ?? payment.created_at)}
                    <span className="block font-mono text-xs">{payment.receipt_number}</span>
                  </td>
                  <td className="px-4 py-3">
                    {payment.student_id ? (
                      <Link href={`/admin/students/${payment.student_id}`} className="font-medium text-ink hover:underline">
                        {payment.student_name}
                      </Link>
                    ) : (
                      <p className="font-medium text-ink">{payment.student_name}</p>
                    )}
                    <a href={`mailto:${payment.student_email}`} className="block text-sky-600 hover:text-navy-900">
                      {payment.student_email}
                    </a>
                    {payment.student_id ? null : <p className="mt-1 text-xs text-ink-muted">Account deleted</p>}
                  </td>
                  <td className="px-4 py-3 text-ink">
                    {payment.course_title}
                    {payment.kind === "renewal" ? <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-navy-900">Renewal</span> : null}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-ink tabular-nums">{formatPrice(payment.amount_inr)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${statusStyle[payment.status]}`}>{statusLabel[payment.status]}</span>
                    {payment.status === "failed" && payment.failure_reason ? <p className="mt-2 max-w-48 text-xs text-ink-muted">{payment.failure_reason}</p> : null}
                    {payment.paid_without_account ? (
                      <p className="mt-2 max-w-48 text-xs font-semibold text-red-800">Paid after deleting the account, so nobody got the course. Refund it.</p>
                    ) : null}
                    {payment.status === "refunded" && payment.refunded_at ? (
                      <p className="mt-2 text-xs text-ink-muted">on {formatTimestamp(payment.refunded_at)}</p>
                    ) : null}
                    {payment.status === "paid" && payment.refunded_inr > 0 ? (
                      <p className="mt-2 text-xs text-ink-muted">{formatPrice(payment.refunded_inr)} refunded</p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-muted">
                    {payment.razorpay_payment_id ?? payment.razorpay_order_id}
                    {payment.method ? <span className="block font-sans">{methodLabel[payment.method] ?? payment.method}</span> : null}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {payment.status === "paid" && settings?.mode !== "off" ? (
                      <RefundControls
                        payment={payment}
                        onDone={(updated, message) => {
                          setPayments((list) => list?.map((item) => (item.id === updated.id ? updated : item)) ?? null);
                          setNotice(message);
                          adminApi.paymentSummary().then(setSummary).catch(() => undefined);
                        }}
                      />
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pager
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        label="Payments"
        busy={turning}
        onPage={(number) => {
          setTurning(true);
          setPage(number);
        }}
      />
    </div>
  );
}
