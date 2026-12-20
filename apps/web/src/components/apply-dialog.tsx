"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { ButtonArrow, buttonClasses } from "@/components/button-link";
import { applicationForms, type ApplicationKind } from "@/content/applications";
import { API_URL } from "@/lib/api";

const inputClass =
  "block w-full rounded-xl border border-navy-900/20 bg-white px-4 py-3 text-ink outline-none transition placeholder:text-ink-muted/60 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20";

type Status = { state: "idle" | "sending" | "sent" } | { state: "error"; message: string };

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    if (typeof body.detail === "string") return body.detail;
    if (Array.isArray(body.detail) && body.detail[0]?.msg) {
      const field = body.detail[0].loc?.at(-1);
      if (field === "email") return "Please check your email address.";
      return String(body.detail[0].msg).replace(/^Value error, /, "");
    }
  } catch {
    // Fall through to the general message.
  }
  return "Something went wrong. Please try again.";
}

/** A button that opens the application form for one way of getting involved. */
export function ApplyDialog({ kind, cta }: { kind: ApplicationKind; cta: string }) {
  const form = applicationForms[kind];
  const dialog = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const id = useId();

  function open() {
    if (status.state === "sent") setStatus({ state: "idle" });
    dialog.current?.showModal();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const answers = Object.fromEntries(form.questions.map((q, i) => [q.label, text(`q${i}`)]));

    setStatus({ state: "sending" });
    try {
      const response = await fetch(`${API_URL}/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          name: text("name"),
          email: text("email"),
          phone: text("phone"),
          answers,
          message: text("message"),
          website: text("website"),
        }),
      });
      if (!response.ok) {
        setStatus({ state: "error", message: await errorMessage(response) });
        return;
      }
      formRef.current?.reset();
      setStatus({ state: "sent" });
    } catch {
      setStatus({ state: "error", message: "We couldn't reach the server. Check your connection and try again." });
    }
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
            aria-label="Close"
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
            <h3 className="mt-5 font-display text-xl font-extrabold text-navy-900">Thank you, we&apos;ve got it.</h3>
            <p className="mx-auto mt-2 max-w-sm text-ink-muted">
              Our team will read your application and get back to you by email soon.
            </p>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className={buttonClasses("secondary", "mt-6 cursor-pointer")}
            >
              Close
            </button>
          </div>
        ) : (
          <form ref={formRef} onSubmit={submit} className="grid gap-5 px-6 py-6 sm:px-8">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id={`${id}-name`} label="Full name">
                <input id={`${id}-name`} name="name" required maxLength={120} autoComplete="name" className={inputClass} />
              </Field>
              <Field id={`${id}-email`} label="Email">
                <input id={`${id}-email`} name="email" type="email" required maxLength={255} autoComplete="email" className={inputClass} />
              </Field>
            </div>
            <Field id={`${id}-phone`} label="Phone number" optional>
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
                  <Field key={question.label} id={fieldId} label={question.label} optional={question.optional}>
                    {question.type === "select" ? (
                      <select {...common} defaultValue="">
                        <option value="" disabled>
                          Choose one
                        </option>
                        {question.options?.map((option) => (
                          <option key={option}>{option}</option>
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

            <Field id={`${id}-message`} label={form.messageLabel} optional>
              <textarea
                id={`${id}-message`}
                name="message"
                rows={4}
                maxLength={3000}
                placeholder={form.messagePlaceholder}
                className={`${inputClass} resize-y`}
              />
            </Field>

            {/* Hidden from people; only bots fill it in. */}
            <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
              <label htmlFor={`${id}-website`}>Leave this empty</label>
              <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" />
            </div>

            {status.state === "error" ? (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
                {status.message}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-navy-900/10 pt-5">
              <p className="text-sm text-ink-muted">We only use these details to reply to you.</p>
              <button type="submit" disabled={sending} className={buttonClasses("primary", "cursor-pointer disabled:cursor-wait disabled:opacity-70")}>
                {sending ? "Sending…" : form.submit}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}

function Field({
  id,
  label,
  optional,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-navy-900">
        {label}
        {optional ? <span className="ml-1 font-normal text-ink-muted">(optional)</span> : null}
      </label>
      {children}
    </div>
  );
}
