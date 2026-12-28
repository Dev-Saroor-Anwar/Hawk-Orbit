"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent, type ReactNode } from "react";

import { hasLocale, localeInfo } from "@/i18n/config";
import { adminApi, errorMessage } from "@/lib/admin-api";
import { formatPrice, formatTimestamp, type AdminStudentDetail } from "@/lib/api";

import { FormSkeleton, LoadError } from "./loading";
import { PaymentBadge } from "./payment-status";
import { StudentBadge } from "./student-badge";
import { cardClass, ConfirmButton, ErrorNote, Field, inputClass, linkClass, Notice, PrimaryButton } from "./ui";
import { useLoad } from "./use-load";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid grid-cols-1 gap-3">
      <h2 id={id} className="font-display text-xl font-extrabold text-navy-900">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return <ul className={`divide-y divide-navy-900/10 text-sm ${cardClass}`}>{children}</ul>;
}

const rowClass = "flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 py-3";

function Correct({ student, onSaved }: { student: AdminStudentDetail; onSaved: (student: AdminStudentDetail) => void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError(null);
    try {
      onSaved(
        await adminApi.correctStudent(student.id, {
          name: String(form.get("name")),
          email: String(form.get("email")),
          correct_certificates: form.get("certificates") === "on",
        }),
      );
    } catch (err) {
      setError(errorMessage(err, "Could not save the details."));
    }
    setSaving(false);
  }

  return (
    <form onSubmit={save} className={`grid gap-5 p-5 sm:p-6 ${cardClass}`}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" htmlFor="student-name">
          <input id="student-name" name="name" required maxLength={120} defaultValue={student.name} className={inputClass} />
        </Field>
        <Field label="Email" htmlFor="student-email">
          <input id="student-email" name="email" type="email" required defaultValue={student.email} className={inputClass} />
        </Field>
      </div>
      {student.certificates.length > 0 ? (
        <label className="flex items-start gap-3 text-sm text-ink">
          <input type="checkbox" name="certificates" className="mt-0.5 size-4 accent-navy-900" />
          <span>Also put the corrected name on {student.certificates.length === 1 ? "their certificate" : `their ${student.certificates.length} certificates`}</span>
        </label>
      ) : null}
      <p className="text-sm text-ink-muted">
        Make sure it is really the student who asks before you change the email. They sign in with it, and the old address gets a message about the change.
      </p>
      <ErrorNote>{error}</ErrorNote>
      <div>
        <PrimaryButton type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save details"}
        </PrimaryButton>
      </div>
    </form>
  );
}

function Facts({ student }: { student: AdminStudentDetail }) {
  const facts: [string, ReactNode][] = [
    ["Email confirmed", student.email_confirmed ? "Yes" : "Not yet"],
    ["Emails in", hasLocale(student.language) ? localeInfo[student.language].name : student.language],
  ];
  if (student.parent_email) {
    facts.push([
      "Parent",
      <span key="parent">
        <a href={`mailto:${student.parent_email}`} className={linkClass}>
          {student.parent_email}
        </a>
        , {student.parent_confirmed_at ? `confirmed ${formatTimestamp(student.parent_confirmed_at)}` : "not confirmed yet"}
      </span>,
    ]);
  }
  if (student.application_count > 0) {
    facts.push([
      "Applications and messages",
      <Link key="applications" href={`/admin/applications?q=${encodeURIComponent(student.email)}`} className={linkClass}>
        See {student.application_count} sent with this email
      </Link>,
    ]);
  }
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-ink-muted">{label}</dt>
          <dd className="font-medium text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Records({ student }: { student: AdminStudentDetail }) {
  return (
    <>
      <Section id="courses-heading" title="Courses">
        {student.courses.length === 0 ? (
          <p className="text-ink-muted">Hasn&rsquo;t joined a course.</p>
        ) : (
          <Rows>
            {student.courses.map((course) => (
              <li key={course.course_id} className={rowClass}>
                <Link href={`/admin/courses/${course.course_id}`} className={linkClass}>
                  {course.title}
                </Link>
                <span className="text-ink-muted">
                  {course.lessons_done} of {course.lesson_count} lectures,{" "}
                  {course.expires_at === null ? "no end date" : course.active ? `until ${formatTimestamp(course.expires_at)}` : `ended ${formatTimestamp(course.expires_at)}`}
                </span>
              </li>
            ))}
          </Rows>
        )}
      </Section>
      {student.certificates.length > 0 ? (
        <Section id="certificates-heading" title="Certificates">
          <Rows>
            {student.certificates.map((certificate) => (
              <li key={certificate.code} className={rowClass}>
                <span className="text-ink">
                  {certificate.course_title}, issued to {certificate.student_name}
                </span>
                <a href={`/certificates/${certificate.code}`} target="_blank" rel="noreferrer" className={`font-mono ${linkClass}`}>
                  {certificate.code}
                </a>
              </li>
            ))}
          </Rows>
        </Section>
      ) : null}
      {student.payments.length > 0 ? (
        <Section id="payments-heading" title="Payments">
          <Rows>
            {student.payments.map((payment) => (
              <li key={payment.id} className={rowClass}>
                <span className="text-ink">
                  {payment.course_title}
                  <span className="block text-ink-muted">
                    {formatTimestamp(payment.paid_at ?? payment.created_at)}, {payment.receipt_number}
                  </span>
                </span>
                <span className="flex items-center gap-3 font-medium text-ink tabular-nums">
                  {formatPrice(payment.amount_inr)}
                  <PaymentBadge status={payment.status} />
                </span>
              </li>
            ))}
          </Rows>
        </Section>
      ) : null}
    </>
  );
}

export function StudentDetail({ id }: { id: number }) {
  const router = useRouter();
  const load = useCallback(() => adminApi.getStudent(id), [id]);
  const { data: student, error, reload, setData } = useLoad(load, "Could not load this student.");
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (error) return <LoadError className="mx-auto max-w-4xl" message={error} onRetry={reload} />;
  if (!student) return <FormSkeleton label="Loading student…" width="max-w-4xl" />;

  async function setBlocked(blocked: boolean) {
    setActionError(null);
    try {
      const updated = await adminApi.setStudentBlocked(id, blocked);
      setData(() => updated);
      setNotice(blocked ? `${updated.name} is blocked and was signed out.` : `${updated.name} can sign in again.`);
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  async function remove() {
    setActionError(null);
    try {
      await adminApi.deleteStudent(id);
      router.push("/admin/students");
    } catch (err) {
      setActionError(errorMessage(err, "Could not delete this account."));
    }
  }

  const blocked = student.status === "blocked";
  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-10">
      <div className="grid gap-4">
        <Link href="/admin/students" className="text-sm font-semibold text-sky-600 hover:text-navy-900">
          ← Students
        </Link>
        <div>
          <h1 className="flex flex-wrap items-center gap-3 font-display text-3xl font-extrabold text-navy-900">
            {student.name}
            <span className="font-sans leading-none">
              <StudentBadge status={student.status} />
            </span>
          </h1>
          <p className="mt-1 text-ink-muted">
            Student no. {student.id}, joined {formatTimestamp(student.joined_at)}
          </p>
        </div>
        <Facts student={student} />
        <Notice>{notice}</Notice>
      </div>

      <Section id="details-heading" title="Correct their details">
        <Correct
          key={`${student.name} ${student.email}`}
          student={student}
          onSaved={(updated) => {
            setData(() => updated);
            setNotice("Details saved.");
          }}
        />
      </Section>

      <Records student={student} />

      <Section id="account-heading" title="Block or delete">
        <div className={`divide-y divide-navy-900/10 ${cardClass}`}>
          {student.status !== "waiting" ? (
            <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
              <p className="flex-[1_1_320px] text-sm text-ink-muted">
                {blocked
                  ? "This student can't sign in. Their courses, progress and certificates are still here."
                  : "Blocking signs the student out at once and keeps them out. Nothing is lost, and you can undo it any time."}
              </p>
              <ConfirmButton
                key={student.status}
                label={blocked ? "Unblock" : "Block…"}
                question={blocked ? `Let ${student.name} sign in again?` : `Block ${student.name}? They can't sign in or watch their courses until you unblock them.`}
                confirmLabel={blocked ? "Unblock" : "Block"}
                busyLabel="Saving…"
                danger={!blocked}
                onConfirm={() => setBlocked(!blocked)}
              />
            </div>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
            <p className="flex-[1_1_320px] text-sm text-ink-muted">
              Deleting removes the account with its courses, progress and certificates. Payment records stay, because the law asks for them. For applications and messages, delete those on their own page.
            </p>
            <ConfirmButton
              label="Delete account…"
              question={
                <>
                  Delete {student.name}&rsquo;s account for good? This can&rsquo;t be undone.
                  {student.certificates.length > 0 ? " Their certificates will stop working when someone checks them." : ""}
                  {student.courses.some((course) => course.active) && student.payments.some((payment) => payment.status === "paid")
                    ? " They paid for a course they can still watch, so agree on a refund first."
                    : ""}
                </>
              }
              confirmLabel="Delete for good"
              busyLabel="Deleting…"
              onConfirm={remove}
            />
          </div>
        </div>
        <ErrorNote>{actionError}</ErrorNote>
      </Section>
    </div>
  );
}
