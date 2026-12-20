"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";

import { buttonClasses } from "@/components/button-link";
import { Field, HoneypotField, inputClass, sendApplication, type FormStatus } from "@/components/form-parts";

export const contactTopics = [
  "General enquiry",
  "Partnership or collaboration",
  "Joining a programme",
  "Volunteering or mentoring",
  "Supporting our work",
  "Something else",
];

/** The general enquiry form on the Contact page. Messages reach the team's inbox and the admin panel. */
export function ContactForm() {
  const id = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<FormStatus>({ state: "idle" });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    setStatus({ state: "sending" });
    const result = await sendApplication({
      kind: "contact",
      name: text("name"),
      email: text("email"),
      phone: text("phone"),
      answers: { Topic: text("topic") },
      message: text("message"),
      website: text("website"),
    });
    if (result.state === "sent") formRef.current?.reset();
    setStatus(result);
  }

  if (status.state === "sent") {
    return (
      <div role="status" className="rounded-3xl bg-white p-8 text-center shadow-xl shadow-navy-900/5 ring-1 ring-navy-900/10 sm:p-10">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-sky-100 text-navy-900">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12 5 5L20 7" />
          </svg>
        </span>
        <h3 className="mt-5 font-display text-2xl font-extrabold text-navy-900">Thank you, your message is on its way.</h3>
        <p className="mx-auto mt-2 max-w-sm text-ink-muted">We read every message and will reply to you by email as soon as we can.</p>
        <button type="button" onClick={() => setStatus({ state: "idle" })} className={buttonClasses("secondary", "mt-6 cursor-pointer")}>
          Send another message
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
      className="relative grid gap-5 rounded-3xl bg-white p-6 shadow-xl shadow-navy-900/5 ring-1 ring-navy-900/10 sm:p-8"
    >
      <div>
        <h2 id={`${id}-title`} className="font-display text-2xl font-extrabold text-navy-900">
          Send us a message
        </h2>
        <p className="mt-1 text-ink-muted">Questions, partnerships or anything else. We usually reply within a few days.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id={`${id}-name`} label="Full name">
          <input id={`${id}-name`} name="name" required maxLength={120} autoComplete="name" className={inputClass} />
        </Field>
        <Field id={`${id}-email`} label="Email">
          <input id={`${id}-email`} name="email" type="email" required maxLength={255} autoComplete="email" className={inputClass} />
        </Field>
        <Field id={`${id}-phone`} label="Phone number" optional>
          <input id={`${id}-phone`} name="phone" type="tel" maxLength={30} autoComplete="tel" placeholder="+91" className={inputClass} />
        </Field>
        <Field id={`${id}-topic`} label="What is it about?">
          <select id={`${id}-topic`} name="topic" required defaultValue="" className={inputClass}>
            <option value="" disabled>
              Choose one
            </option>
            {contactTopics.map((topic) => (
              <option key={topic}>{topic}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field id={`${id}-message`} label="Message">
        <textarea id={`${id}-message`} name="message" required rows={5} maxLength={3000} className={`${inputClass} resize-y`} />
      </Field>
      <HoneypotField id={`${id}-website`} />

      {status.state === "error" ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {status.message}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-ink-muted">
          We only use these details to reply to you. See our{" "}
          <Link href="/privacy-policy" className="font-medium text-navy-900 underline decoration-sky-500 underline-offset-2">
            privacy policy
          </Link>
          .
        </p>
        <button type="submit" disabled={sending} className={buttonClasses("primary", "cursor-pointer disabled:cursor-wait disabled:opacity-70")}>
          {sending ? "Sending…" : "Send message"}
        </button>
      </div>
    </form>
  );
}
