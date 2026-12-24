import type { ReactNode } from "react";

import { API_URL } from "@/lib/api";

/** Shared pieces of the public forms: application dialogs and the contact form. */

export const inputClass =
  "block w-full rounded-xl border border-navy-900/20 bg-white px-4 py-3 text-ink shadow-input outline-none transition placeholder:text-ink-muted/60 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20";

export function Field({
  id,
  label,
  optional,
  optionalLabel = "(optional)",
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  optionalLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-navy-900">
        {label}
        {optional ? <span className="ml-1 font-normal text-ink-muted">{optionalLabel}</span> : null}
      </label>
      {children}
    </div>
  );
}

/** A field hidden from people. Bots that fill in every field fill this too. */
export function HoneypotField({ id, label = "Leave this empty" }: { id: string; label?: string }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
      <label htmlFor={id}>{label}</label>
      <input id={id} name="website" tabIndex={-1} autoComplete="off" />
    </div>
  );
}

export type FormStatus = { state: "idle" | "sending" | "sent" } | { state: "error"; message: string };

export type ApplicationPayload = {
  kind: "student" | "volunteer" | "mentor" | "partner" | "contact";
  name: string;
  email: string;
  phone: string;
  answers: Record<string, string>;
  message: string;
  website: string;
};

/** Error messages shown under a form, in the page's language. */
export type FormErrors = { email: string; general: string; network: string };

const englishErrors: FormErrors = {
  email: "Please check your email address.",
  general: "Something went wrong. Please try again.",
  network: "We couldn't reach the server. Check your connection and try again.",
};

/**
 * The message to show for a failed request. The server writes its messages in English,
 * so other languages show their own general message instead.
 */
async function errorMessage(response: Response, errors: FormErrors, english: boolean): Promise<string> {
  try {
    const body = await response.json();
    if (Array.isArray(body.detail) && body.detail[0]?.loc?.at(-1) === "email") return errors.email;
    if (!english) return errors.general;
    if (typeof body.detail === "string") return body.detail;
    if (Array.isArray(body.detail) && body.detail[0]?.msg) {
      return String(body.detail[0].msg).replace(/^Value error, /, "");
    }
  } catch {
    // Fall through to the general message.
  }
  return errors.general;
}

/** Send an application or contact message. Resolves to the status to show next. */
export async function sendApplication(
  payload: ApplicationPayload,
  errors: FormErrors = englishErrors,
  english = true,
): Promise<FormStatus> {
  try {
    const response = await fetch(`${API_URL}/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) return { state: "error", message: await errorMessage(response, errors, english) };
    return { state: "sent" };
  } catch {
    return { state: "error", message: errors.network };
  }
}
