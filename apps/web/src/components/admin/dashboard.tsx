"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { adminApi } from "@/lib/admin-api";
import { formatPrice, formatTimestamp, type Change, type Overview } from "@/lib/api";

import { useAdmin } from "./admin-context";
import { LoadError, OverviewSkeleton } from "./loading";
import { cardClass, linkClass, PageHeading } from "./ui";
import { useLoad } from "./use-load";

type Todo = { text: string; action: string; href: string; urgent?: boolean };

const count = (number: number, one: string, many: string) => `${number.toLocaleString("en-IN")} ${number === 1 ? one : many}`;

/** What someone should look at, the most pressing first. */
function todos({ people, failed_jobs, two_step_enabled }: Overview): Todo[] {
  const list: Todo[] = [];
  if (people?.payments_without_account)
    list.push({
      text: `${count(people.payments_without_account, "payment", "payments")} came in after the student had deleted their account. Refund ${people.payments_without_account === 1 ? "it" : "them"}.`,
      action: "See payments",
      href: "/admin/payments",
      urgent: true,
    });
  if (failed_jobs)
    list.push({
      text: `${count(failed_jobs, "background job", "background jobs")} failed, such as an email or a photo.`,
      action: "See failed jobs",
      href: "/admin/jobs",
      urgent: true,
    });
  if (people?.unread_applications)
    list.push({
      text: `${count(people.unread_applications, "application or message", "applications and messages")} not read yet.`,
      action: "Read them",
      href: "/admin/applications",
    });
  if (people?.applications_ending)
    list.push({
      text: `${count(people.applications_ending, "application", "applications")} will be deleted within 30 days. Keep the ones from people who are taking part.`,
      action: "Look through them",
      href: "/admin/applications",
    });
  if (people && !people.email_ready)
    list.push({
      text: "The website can't send emails yet, so students can't reset a password and get no receipts by email.",
      action: "See what is waiting",
      href: "/admin/jobs",
    });
  if (people && people.payments_mode !== "live")
    list.push({
      text: people.payments_mode === "test" ? "Payments are in test mode, so no real money moves." : "Online payment is off, so nobody can buy a course.",
      action: "See payments",
      href: "/admin/payments",
    });
  if (!two_step_enabled)
    list.push({
      text: "Your account is protected by a password only. Add a code from your phone.",
      action: "Turn on two-step sign-in",
      href: "/admin/account",
    });
  return list;
}

function NeedsAttention({ list }: { list: Todo[] }) {
  return (
    <section aria-labelledby="attention-heading" className={`p-5 sm:p-6 ${cardClass}`}>
      <h2 id="attention-heading" className="font-display text-lg font-extrabold text-navy-900">
        Needs attention
      </h2>
      {list.length === 0 ? (
        <p className="mt-2 text-ink-muted">Nothing right now.</p>
      ) : (
        <ul className="mt-2 divide-y divide-navy-900/10">
          {list.map((item) => (
            <li key={item.text} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
              <p className="flex flex-[1_1_320px] items-baseline gap-3 text-ink">
                <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${item.urgent ? "bg-red-600" : "bg-sky-500"}`} />
                {item.text}
              </p>
              <Link href={item.href} className={`flex min-h-11 items-center text-sm font-semibold ${linkClass}`}>
                {item.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Stat({ label, value, hint, href }: { label: string; value: string; hint: string; href: string }) {
  return (
    <div className={`relative p-5 transition hover:ring-navy-900/40 ${cardClass}`}>
      <dt className="text-sm text-ink-muted">
        <Link href={href} className="after:absolute after:inset-0 after:rounded-2xl">
          {label}
        </Link>
      </dt>
      <dd className="mt-1 font-display text-3xl font-extrabold text-navy-900 tabular-nums">{value}</dd>
      <dd className="mt-1 text-sm text-ink-muted tabular-nums">{hint}</dd>
    </div>
  );
}

function ChangeStat({ label, change, href, show = (number) => number.toLocaleString("en-IN") }: { label: string; change: Change; href: string; show?: (value: number) => string }) {
  return <Stat label={label} value={show(change.now)} hint={`${show(change.before)} in the 30 days before`} href={href} />;
}

function Recent({ title, href, empty, children }: { title: string; href: string; empty: string | null; children: ReactNode }) {
  return (
    <section className={`p-5 sm:p-6 ${cardClass}`}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-lg font-extrabold text-navy-900">{title}</h2>
        <Link href={href} aria-label={`All ${title.toLowerCase().replace("newest ", "").replace("latest ", "")}`} className={`flex min-h-11 items-center text-sm font-semibold ${linkClass}`}>
          See all
        </Link>
      </div>
      {empty ? <p className="mt-1 text-ink-muted">{empty}</p> : <ul className="mt-1 divide-y divide-navy-900/10">{children}</ul>}
    </section>
  );
}

function Numbers({ data }: { data: Overview }) {
  const { people } = data;
  const rupees = (amount: number) => formatPrice(Math.round(amount));
  return (
    <section aria-labelledby="numbers-heading">
      <h2 id="numbers-heading" className="font-display text-lg font-extrabold text-navy-900">
        Last 30 days
      </h2>
      <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {people ? (
          <>
            <ChangeStat label="Money received" change={people.received_inr} href="/admin/payments" show={rupees} />
            <ChangeStat label="New students" change={people.new_students} href="/admin/students" />
            <ChangeStat label="Courses joined" change={people.courses_joined} href="/admin/courses" />
          </>
        ) : null}
        <ChangeStat label="Visitors to the website" change={data.visitors} href="/admin/visits" />
      </dl>
    </section>
  );
}

function Totals({ data }: { data: Overview }) {
  const { people } = data;
  const facts = [
    people ? count(people.student_count, "student", "students") : null,
    `${count(data.published_courses, "course", "courses")} on the website`,
    data.hidden_courses ? `${count(data.hidden_courses, "course", "courses")} hidden` : null,
    count(data.photo_count, "photo", "photos"),
    people?.access_ending ? `${count(people.access_ending, "student's access", "students' access")} to a paid course ends within 15 days` : null,
  ].filter(Boolean);
  return <p className="text-sm text-ink-muted">In all: {facts.join(", ")}.</p>;
}

export function Dashboard() {
  const { admin } = useAdmin();
  const { data, error, reload } = useLoad(adminApi.overview, "Could not load the overview.");

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8">
      <PageHeading title="Overview">Signed in as {admin.name}.</PageHeading>
      {error ? <LoadError message={error} onRetry={reload} /> : null}
      {!data && !error ? <OverviewSkeleton label="Loading the overview…" /> : null}
      {data ? (
        <>
          <NeedsAttention list={todos(data)} />
          <Numbers data={data} />
          {data.people ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Recent title="Latest payments" href="/admin/payments" empty={data.people.recent_payments.length ? null : "No payments yet."}>
                {data.people.recent_payments.map((payment) => (
                  <li key={payment.id} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{payment.student_name}</p>
                      <p className="truncate text-ink-muted">{payment.course_title}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-medium text-ink tabular-nums">{formatPrice(payment.amount_inr)}</p>
                      <p className="text-ink-muted">{formatTimestamp(payment.paid_at ?? payment.created_at)}</p>
                    </div>
                  </li>
                ))}
              </Recent>
              <Recent title="Newest students" href="/admin/students" empty={data.people.recent_students.length ? null : "No students yet."}>
                {data.people.recent_students.map((student) => (
                  <li key={student.id} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                    <Link href={`/admin/students/${student.id}`} className={`min-w-0 truncate ${linkClass}`}>
                      {student.name}
                    </Link>
                    <p className="shrink-0 text-ink-muted">{formatTimestamp(student.joined_at)}</p>
                  </li>
                ))}
              </Recent>
            </div>
          ) : null}
          <Totals data={data} />
        </>
      ) : null}
    </div>
  );
}
