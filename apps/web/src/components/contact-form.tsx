"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";

import { buttonClasses } from "@/components/button-link";
import { Field, HoneypotField, inputClass, sendApplication, type FormStatus } from "@/components/form-parts";
import type { Content } from "@/content";

/**
 * The general enquiry form on the Contact page. Messages reach the team's inbox and the admin panel.
 * Topics are sent in English (`reference`) whatever the page's language, and `language` tells the
 * team which language the visitor used, when it is not English.
 */
export function ContactForm({
  labels,
  reference,
  language,
  privacyHref,
}: {
  labels: Content["ui"]["forms"];
  reference: string[];
  language: string;
  privacyHref: string;
}) {
  const t = labels.contact;
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<FormStatus>({ state: "idle" });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    setStatus({ state: "sending" });
    const answers: Record<string, string> = { Topic: text("topic") };
    if (language) answers["Language"] = language;
    const result = await sendApplication(
      {
        kind: "contact",
        name: text("name"),
        email: text("email"),
        phone: text("phone"),
        answers,
        message: text("message"),
        website: text("website"),
      },
      labels.errors,
      !language,
    );
    if (result.state === "sent") formRef.current?.reset();
    setStatus(result);
  }

  if (status.state === "sent") {
    return (
      <div role="status" className="rounded-3xl bg-white p-8 text-center shadow-panel ring-1 ring-navy-900/10 sm:p-10">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-sky-100 text-navy-900">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12 5 5L20 7" />
          </svg>
        </span>
        <h3 className="mt-5 font-display text-2xl font-extrabold text-navy-900">{t.sentTitle}</h3>
        <p className="mx-auto mt-2 max-w-sm text-ink-muted">{t.sentBody}</p>
        <button type="button" onClick={() => setStatus({ state: "idle" })} className={buttonClasses("secondary", "mt-6 cursor-pointer")}>
          {t.sendAnother}
        </button>
      </div>
    );
  }

  const sending = status.state === "sending";

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      aria-labelledby={`${id}-title`}
      className="relative grid gap-5 rounded-3xl bg-white p-6 shadow-panel ring-1 ring-navy-900/10 sm:p-8"
    >
      <div>
        <h2 id={`${id}-title`} className="font-display text-2xl font-extrabold text-navy-900">
          {t.title}
        </h2>
        <p className="mt-1 text-ink-muted">{t.intro}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={`${id}-name`} label={labels.fullName}>
          <input id={`${id}-name`} name="name" required maxLength={120} autoComplete="name" className={inputClass} />
        </Field>
        <Field id={`${id}-email`} label={labels.email}>
          <input id={`${id}-email`} name="email" type="email" required maxLength={255} autoComplete="email" className={inputClass} />
        </Field>
        <Field id={`${id}-phone`} label={labels.phone} optional optionalLabel={labels.optional}>
          <input id={`${id}-phone`} name="phone" type="tel" maxLength={30} autoComplete="tel" placeholder="+91" className={inputClass} />
        </Field>
        <Field id={`${id}-topic`} label={t.topic}>
          <select id={`${id}-topic`} name="topic" required defaultValue="" className={inputClass}>
            <option value="" disabled>
              {labels.chooseOne}
            </option>
            {t.topics.map((topic, index) => (
              <option key={topic} value={reference[index] ?? topic}>
                {topic}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field id={`${id}-message`} label={t.message}>
        <textarea id={`${id}-message`} name="message" required rows={5} maxLength={3000} className={`${inputClass} resize-y`} />
      </Field>
      <HoneypotField id={`${id}-website`} label={labels.honeypot} />

      {status.state === "error" ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {status.message}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-ink-muted">
          {t.privacyBefore}{" "}
          <Link href={privacyHref} className="font-medium text-navy-900 underline decoration-sky-500 underline-offset-2">
            {t.privacyLink}
          </Link>
          {t.privacyAfter}
        </p>
        <button type="submit" disabled={sending} className={buttonClasses("primary", "cursor-pointer disabled:cursor-wait disabled:opacity-70")}>
          {sending ? labels.sending : t.submit}
        </button>
      </div>
    </form>
  );
}
