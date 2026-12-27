import type { ReactNode } from "react";

/** One grey shape standing in for a piece of content. Give it the size of what it replaces. */
export function Bone({ className = "" }: { className?: string }) {
  return <span className={`block animate-pulse rounded-lg bg-navy-900/10 motion-reduce:animate-none ${className}`} />;
}

/** Wraps the shapes shown while something loads. Screen readers hear ``label`` instead of the shapes. */
export function Skeleton({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" data-skeleton="">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className={className}>
        {children}
      </div>
    </div>
  );
}

/** The same shape several times over. */
export function repeat(count: number, render: (index: number) => ReactNode): ReactNode[] {
  return Array.from({ length: count }, (_, index) => render(index));
}
