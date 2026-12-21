"use client";

import { useId, useRef, useState, type FormEvent } from "react";

import { ButtonArrow, buttonClasses } from "@/components/button-link";
import { Field, HoneypotField, inputClass, sendApplication, type FormStatus } from "@/components/form-parts";
import type { ApplicationForm, ApplicationKind, Content } from "@/content";

/**
 * A button that opens the application form for one way of getting involved.
 *
 * `form` is the form in the page's language. `reference` is the same form in English: the
 * team's email and the admin panel always get English question labels and answers, so an
 * application reads the same whichever language it was sent in. `language` names the
 * applicant's language when it is not English, so the team knows how to reply.
 */
export function ApplyDialog({
  kind,
  cta,
  form,
  reference,
  language,
  labels,
}: {
  kind: ApplicationKind;
  cta: string;
  form: ApplicationForm;
  reference: ApplicationForm;
  language: string;
  labels: Content["ui"]["forms"];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<FormStatus>({ state: "idle" });
  const id = useId();

  function open() {
    if (status.state === "sent") setStatus({ state: "idle" });
    dialog.current?.showModal();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const answers: Record<string, string> = Object.fromEntries(
      reference.questions.map((q, i) => [q.label, text(`q${i}`)]),
    );
    if (language) answers["Language"] = language;

    setStatus({ state: "sending" });
    const result = await sendApplication(
      {
        kind,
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

  const sending = status.state === "sending";

  return (
    <>
      <button type="button" onClick={open} className={buttonClasses("primary", "mt-6 cursor-pointer")}>
        {cta}
        <ButtonArrow />
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-3xl bg-paper p-0 text-ink shadow-2xl shadow-navy-950/30 backdrop:bg-navy-950/50 backdrop:backdrop-blur-sm open:animate-[dialog-in_200ms_ease-out]"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-navy-900/10 bg-paper/95 px-6 py-5 backdrop-blur sm:px-8">
          <div>
            <h2 id={`${id}-title`} className="font-display text-2xl font-extrabold text-navy-900">
              {form.heading}
            </h2>
            <p className="mt-1 text-ink-muted">{form.intro}</p>
          </div>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label={labels.close}
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-navy-900 transition hover:bg-sky-100 active:scale-95 focus-visible:outline-2 focus-visible:outline-sky-500"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        {status.state === "sent" ? (
          <div className="px-6 py-10 text-center sm:px-8" role="status">
            <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-sky-100 text-navy-900">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 5 5L20 7" />
              </svg>
            </span>
            <h3 className="mt-5 font-display text-xl font-extrabold text-navy-900">{labels.applicationSent.title}</h3>
            <p className="mx-auto mt-2 max-w-sm text-ink-muted">
              {labels.applicationSent.body}
            </p>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className={buttonClasses("secondary", "mt-6 cursor-pointer")}
            >
              {labels.close}
            </button>
          </div>
        ) : (
          <form ref={formRef} onSubmit={submit} className="grid gap-5 px-6 py-6 sm:px-8">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id={`${id}-name`} label={labels.fullName}>
                <input id={`${id}-name`} name="name" required maxLength={120} autoComplete="name" className={inputClass} />
              </Field>
              <Field id={`${id}-email`} label={labels.email}>
                <input id={`${id}-email`} name="email" type="email" required maxLength={255} autoComplete="email" className={inputClass} />
              </Field>
            </div>
            <Field id={`${id}-phone`} label={labels.phone} optional optionalLabel={labels.optional}>
              <input id={`${id}-phone`} name="phone" type="tel" maxLength={30} autoComplete="tel" placeholder="+91" className={inputClass} />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              {form.questions.map((question, index) => {
                const fieldId = `${id}-q${index}`;
                const common = {
                  id: fieldId,
                  name: `q${index}`,
                  required: !question.optional,
                  className: inputClass,
                };
                return (
                  <Field
                    key={question.label}
                    id={fieldId}
                    label={question.label}
                    optional={question.optional}
                    optionalLabel={labels.optional}
                  >
                    {question.type === "select" ? (
                      <select {...common} defaultValue="">
                        <option value="" disabled>
                          {labels.chooseOne}
                        </option>
                        {question.options?.map((option, optionIndex) => (
                          <option key={option} value={reference.questions[index]?.options?.[optionIndex] ?? option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        {...common}
                        type={question.type}
                        min={question.type === "number" ? 0 : undefined}
                        max={question.type === "number" ? 99 : undefined}
                        maxLength={question.type === "number" ? undefined : 500}
                        placeholder={question.placeholder}
                        autoComplete={question.autoComplete}
                      />
                    )}
                  </Field>
                );
              })}
            </div>

            <Field id={`${id}-message`} label={form.messageLabel} optional optionalLabel={labels.optional}>
              <textarea
                id={`${id}-message`}
                name="message"
                rows={4}
                maxLength={3000}
                placeholder={form.messagePlaceholder}
                className={`${inputClass} resize-y`}
              />
            </Field>

            <HoneypotField id={`${id}-website`} label={labels.honeypot} />

            {status.state === "error" ? (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
                {status.message}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-navy-900/10 pt-5">
              <p className="text-sm text-ink-muted">{labels.privacyNote}</p>
              <button type="submit" disabled={sending} className={buttonClasses("primary", "cursor-pointer disabled:cursor-wait disabled:opacity-70")}>
                {sending ? labels.sending : form.submit}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
