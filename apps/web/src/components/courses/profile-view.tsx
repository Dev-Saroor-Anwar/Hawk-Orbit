"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { buttonClasses } from "@/components/button-link";
import { Field, inputClass } from "@/components/form-parts";
import { Outage } from "@/components/outage";
import { ProfileSkeleton } from "@/components/page-skeletons";
import { fill } from "@/content";
import { localizePath, type Locale } from "@/i18n/config";
import { ApiError, isOutage } from "@/lib/admin-api";
import type { Student } from "@/lib/api";
import { studentApi } from "@/lib/student-api";

import { AccountCard, accountError, DoneNote, ErrorNote } from "./account-card";
import type { CourseText } from "./types";
import { forgetWatched } from "./watch-record";

type Props = { locale: Locale; t: CourseText; student: Student };

function errorText(err: unknown, t: CourseText): string {
  const status = err instanceof ApiError ? err.status : null;
  if (status === 400) return t.profile.wrongPassword;
  if (status === 409) return t.profile.emailTaken;
  if (status === 503) return t.profile.emailUnavailable;
  return accountError(err, t);
}

/** One form of the page: what it sends, whether it is busy, and how it went. */
function useForm(t: CourseText) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  /** ``work`` returns what to say once it worked. */
  async function send(work: () => Promise<string>) {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      setDone(await work());
    } catch (err) {
      setError(errorText(err, t));
    }
    setBusy(false);
  }
  const notes = error ? <ErrorNote>{error}</ErrorNote> : done ? <DoneNote>{done}</DoneNote> : null;
  return { busy, notes, setError, send };
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-5 rounded-3xl bg-white p-6 ring-1 ring-navy-900/10 sm:p-8">
      <h2 id={id} className="font-display text-2xl font-extrabold text-navy-900">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Password({ id, label, isNew = false, hint }: { id: string; label: string; isNew?: boolean; hint?: string }) {
  return (
    <Field id={id} label={label}>
      <input
        id={id}
        name={id}
        type="password"
        required
        minLength={isNew ? 10 : undefined}
        maxLength={200}
        autoComplete={isNew ? "new-password" : "current-password"}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={inputClass}
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
    </Field>
  );
}

function Submit({ busy, label, busyLabel }: { busy: boolean; label: string; busyLabel: string }) {
  return (
    <div>
      <button type="submit" disabled={busy} className={buttonClasses("primary", "disabled:cursor-wait disabled:opacity-70")}>
        {busy ? busyLabel : label}
      </button>
    </div>
  );
}

function NameSection({ t, student }: Props) {
  const p = t.profile;
  const { busy, notes, send } = useForm(t);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    void send(async () => {
      await studentApi.rename(name);
      return p.nameSaved;
    });
  }

  return (
    <Section id="name-heading" title={p.nameTitle}>
      <form onSubmit={save} className="grid gap-5">
        <Field id="name" label={t.account.name}>
          <input id="name" name="name" required maxLength={120} autoComplete="name" defaultValue={student.name} aria-describedby="name-hint" className={inputClass} />
          <p id="name-hint" className="text-sm text-ink-muted">
            {p.certificatesKeep}
          </p>
        </Field>
        {notes}
        <Submit busy={busy} label={p.saveName} busyLabel={p.saving} />
      </form>
    </Section>
  );
}

function EmailSection({ locale, t, student }: Props) {
  const p = t.profile;
  const { busy, notes, send } = useForm(t);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const email = String(form.get("new-email") ?? "").trim();
    void send(async () => {
      await studentApi.changeEmail(email, String(form.get("email-password")), locale);
      element.reset();
      return fill(p.linkSent, { email });
    });
  }

  return (
    <Section id="email-heading" title={p.emailTitle}>
      <p className="break-words text-ink-muted">{fill(p.emailNow, { email: student.email })}</p>
      <form onSubmit={save} className="grid gap-5">
        <Field id="new-email" label={p.newEmail}>
          <input id="new-email" name="new-email" type="email" required autoComplete="email" className={inputClass} />
        </Field>
        <Password id="email-password" label={p.currentPassword} />
        {notes}
        <Submit busy={busy} label={t.account.sendLink} busyLabel={t.account.sendingLink} />
      </form>
    </Section>
  );
}

function PasswordSection({ t }: Props) {
  const p = t.profile;
  const a = t.account;
  const { busy, notes, setError, send } = useForm(t);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const password = String(form.get("new-password"));
    if (password !== String(form.get("repeat-password"))) return setError(a.passwordsDiffer);
    void send(async () => {
      await studentApi.changePassword(String(form.get("current-password")), password);
      element.reset();
      return p.passwordSaved;
    });
  }

  return (
    <Section id="password-heading" title={p.passwordTitle}>
      <form onSubmit={save} className="grid gap-5">
        <Password id="current-password" label={p.currentPassword} />
        <Password id="new-password" label={a.newPassword} isNew hint={a.passwordHint} />
        <Password id="repeat-password" label={a.repeatPassword} isNew />
        {notes}
        <Submit busy={busy} label={a.savePassword} busyLabel={a.savingPassword} />
      </form>
    </Section>
  );
}

function DeleteSection({ t, onDeleted }: Props & { onDeleted: () => void }) {
  const p = t.profile;
  const [open, setOpen] = useState(false);
  const { busy, notes, send } = useForm(t);

  function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("delete-password"));
    void send(async () => {
      await studentApi.deleteAccount(password);
      forgetWatched();
      onDeleted();
      return p.deletedTitle;
    });
  }

  return (
    <Section id="delete-heading" title={p.deleteTitle}>
      <p className="text-ink">{p.deleteIntro}</p>
      <p className="text-sm text-ink-muted">{p.deleteKept}</p>
      {open ? (
        <form onSubmit={remove} className="grid gap-5">
          <Password id="delete-password" label={p.currentPassword} />
          {notes}
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-red-700 px-6 text-sm font-semibold text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 disabled:cursor-wait disabled:opacity-70"
            >
              {busy ? p.deleting : p.deleteConfirm}
            </button>
            <button type="button" onClick={() => setOpen(false)} className={buttonClasses("secondary")}>
              {p.cancel}
            </button>
          </div>
        </form>
      ) : (
        <div>
          <button type="button" onClick={() => setOpen(true)} className={buttonClasses("secondary")}>
            {p.deleteStart}
          </button>
        </div>
      )}
    </Section>
  );
}

/** The student's own name, email and password, and deleting the account. */
export function ProfileView({ locale, t }: { locale: Locale; t: CourseText }) {
  const p = t.profile;
  const router = useRouter();
  const [student, setStudent] = useState<Student | null>(null);
  const [down, setDown] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    studentApi
      .me()
      .then(setStudent)
      .catch((err) => {
        if (isOutage(err)) setDown(true);
        else router.replace(localizePath(locale, "/account?next=/account/profile"));
      });
  }, [router, locale, attempt]);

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
  if (deleted) {
    return (
      <AccountCard title={p.deletedTitle} intro={p.deletedBody}>
        <Link href={localizePath(locale, "/")} className={buttonClasses("primary", "mt-6 w-full")}>
          {p.home}
        </Link>
      </AccountCard>
    );
  }
  if (!student) return <ProfileSkeleton label={t.account.loading} />;

  const props = { locale, t, student };
  return (
    <div className="mx-auto grid max-w-2xl gap-6">
      <div>
        <Link href={localizePath(locale, "/account")} className="inline-flex min-h-11 items-center text-sm font-semibold text-sky-600 hover:text-navy-900">
          ← {p.back}
        </Link>
        <h1 className="mt-2 font-display text-4xl font-extrabold text-navy-900">{p.title}</h1>
        <p className="mt-2 text-ink-muted">{p.intro}</p>
      </div>
      <NameSection {...props} />
      <EmailSection {...props} />
      <PasswordSection {...props} />
      <DeleteSection {...props} onDeleted={() => setDeleted(true)} />
    </div>
  );
}
