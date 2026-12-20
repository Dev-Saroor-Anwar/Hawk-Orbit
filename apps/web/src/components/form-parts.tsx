import type { ReactNode } from "react";

import { API_URL } from "@/lib/api";

/** Shared pieces of the public forms: application dialogs and the contact form. */

export const inputClass =
  "block w-full rounded-xl border border-navy-900/20 bg-white px-4 py-3 text-ink shadow-input outline-none transition placeholder:text-ink-muted/60 focus:border-sky-500 focus:ring-4 focus:ring-sky-500/20";

export function Field({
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

/** A field hidden from people. Bots that fill in every field fill this too. */
export function HoneypotField({ id }: { id: string }) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
      <label htmlFor={id}>Leave this empty</label>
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

/** Send an application or contact message. Resolves to the status to show next. */
export async function sendApplication(payload: ApplicationPayload): Promise<FormStatus> {
  try {
    const response = await fetch(`${API_URL}/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) return { state: "error", message: await errorMessage(response) };
    return { state: "sent" };
  } catch {
    return { state: "error", message: "We couldn't reach the server. Check your connection and try again." };
  }
}
