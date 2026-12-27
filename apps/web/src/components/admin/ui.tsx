import type { ButtonHTMLAttributes, ReactNode } from "react";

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
