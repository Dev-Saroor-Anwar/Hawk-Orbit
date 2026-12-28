"use client";

import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";

export const inputClass =
  "block w-full rounded-lg border border-navy-900/20 bg-white px-3.5 py-2.5 text-ink outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/30 aria-invalid:border-red-600";

export function Field({
  label,
  htmlFor,
  hint,
  optional,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
        {optional ? <span className="ml-1 font-normal text-ink-muted">(optional)</span> : null}
      </label>
      {children}
      {hint ? <p className="text-sm text-ink-muted">{hint}</p> : null}
    </div>
  );
}

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500";

export function PrimaryButton({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`${base} bg-navy-900 text-white hover:bg-navy-800 ${className}`} />;
}

export function SecondaryButton({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`${base} border border-navy-900/20 bg-white text-navy-900 hover:border-navy-900 ${className}`}
    />
  );
}

export function DangerButton({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...props} className={`${base} bg-red-700 text-white hover:bg-red-800 ${className}`} />;
}

export const cardClass = "rounded-2xl bg-white ring-1 ring-navy-900/10";
export const linkClass = "font-medium text-sky-600 underline-offset-2 hover:text-navy-900 hover:underline";

export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold text-navy-900">{title}</h1>
      {children ? <p className="mt-1 max-w-2xl text-ink-muted">{children}</p> : null}
    </div>
  );
}

/** Says what just happened. Always on the page, so screen readers notice the change. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    <div aria-live="polite" className="empty:hidden">
      {children ? <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{children}</p> : null}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
      {children}
    </p>
  ) : null;
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-navy-900/20 bg-white p-10 text-center">
      <h2 className="font-display text-xl font-extrabold text-navy-900">{title}</h2>
      <p className="mt-2 text-ink-muted">{children}</p>
    </div>
  );
}

const tones = {
  good: "bg-emerald-100 text-emerald-800",
  warn: "bg-amber-100 text-amber-900",
  bad: "bg-red-100 text-red-800",
  plain: "bg-sky-100 text-navy-900",
  quiet: "bg-navy-900/5 text-ink-muted",
};

export function Badge({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

/** A button that asks once more before it does something. */
export function ConfirmButton({
  label,
  question,
  confirmLabel,
  busyLabel,
  danger = true,
  onConfirm,
}: {
  label: string;
  question: ReactNode;
  confirmLabel: string;
  busyLabel: string;
  danger?: boolean;
  /** Errors are for the caller to show. */
  onConfirm: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!open) {
    return (
      <SecondaryButton type="button" onClick={() => setOpen(true)}>
        {label}
      </SecondaryButton>
    );
  }
  const Confirm = danger ? DangerButton : PrimaryButton;
  return (
    <div role="group" className={`grid w-full gap-3 rounded-xl p-4 text-sm text-ink ${danger ? "bg-red-50" : "bg-sky-50"}`}>
      <p>{question}</p>
      <div className="flex flex-wrap gap-2">
        <Confirm
          type="button"
          autoFocus
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await onConfirm();
            setBusy(false);
            setOpen(false);
          }}
        >
          {busy ? busyLabel : confirmLabel}
        </Confirm>
        <SecondaryButton type="button" disabled={busy} onClick={() => setOpen(false)}>
          Cancel
        </SecondaryButton>
      </div>
    </div>
  );
}

/** Narrows down a list that is already loaded, while typing. */
export function ListSearch({ label, value, onChange, className = "" }: { label: string; value: string; onChange: (value: string) => void; className?: string }) {
  return (
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`${inputClass} max-w-md ${className}`}
    />
  );
}

/** Whether every word of the search is somewhere in the texts. */
export function matches(search: string, ...texts: (string | null | undefined)[]): boolean {
  const all = texts.filter(Boolean).join(" ").toLowerCase();
  return search.toLowerCase().split(/\s+/).every((word) => all.includes(word));
}

/** Previous and next buttons under a long list. Shows nothing when everything fits on one page. */
export function Pager({
  page,
  pageSize,
  total,
  label,
  busy,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  /** What the list holds, for screen readers, such as "Payments". */
  label: string;
  busy?: boolean;
  onPage: (page: number) => void;
}) {
  if (total <= pageSize) return null;
  const first = page * pageSize + 1;
  const last = Math.min(total, first + pageSize - 1);
  return (
    <nav aria-label={`${label} pages`} className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p aria-live="polite" className="text-sm text-ink-muted tabular-nums">
        {first.toLocaleString("en-IN")} to {last.toLocaleString("en-IN")} of {total.toLocaleString("en-IN")}
      </p>
      <div className="flex gap-2">
        <SecondaryButton type="button" disabled={busy || page === 0} onClick={() => onPage(page - 1)}>
          Previous
        </SecondaryButton>
        <SecondaryButton type="button" disabled={busy || last >= total} onClick={() => onPage(page + 1)}>
          Next
        </SecondaryButton>
      </div>
    </nav>
  );
}
