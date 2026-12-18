import Link from "next/link";
import type { ReactNode } from "react";

const styles = {
  primary: "bg-navy-900 text-white hover:bg-navy-800",
  secondary: "border border-navy-900/25 text-navy-900 hover:border-navy-900 hover:bg-navy-900/5",
  light: "bg-white text-navy-900 hover:bg-sky-50",
  ghostLight: "border border-white/40 text-white hover:border-white hover:bg-white/10",
};

export function ButtonLink({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: keyof typeof styles;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${styles[variant]} ${className}`}
    >
      {children}
    </Link>
  );
}
