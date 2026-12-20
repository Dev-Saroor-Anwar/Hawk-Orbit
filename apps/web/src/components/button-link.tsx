import Link from "next/link";
import type { ReactNode } from "react";

const styles = {
  primary: "bg-navy-900 text-white shadow-button hover:bg-navy-800 hover:shadow-button-hover active:bg-navy-950 active:shadow-card",
  secondary:
    "border border-navy-900/25 bg-paper text-navy-900 shadow-card hover:border-navy-900 hover:bg-sky-50 hover:shadow-card-hover active:bg-sky-100 active:shadow-card",
  light: "bg-white text-navy-900 shadow-photo hover:bg-sky-50 hover:shadow-button-hover active:bg-sky-100",
  ghostLight: "border border-white/40 text-white hover:border-white hover:bg-white/10 active:bg-white/20",
};

/** Hover lifts the button; pressing pushes it back down so every tap is felt. */
export const pressable =
  "transition-[transform,background-color,border-color,box-shadow,color] duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] motion-reduce:transform-none";

/** Classes for anything that should look like a ButtonLink, such as a real <button>. */
export function buttonClasses(variant: keyof typeof styles = "primary", className = "") {
  return `group/button inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 ${pressable} ${styles[variant]} ${className}`;
}

export function ButtonArrow() {
  return (
    <span aria-hidden="true" className="transition-transform duration-200 group-hover/button:translate-x-1">
      →
    </span>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
  arrow = false,
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: keyof typeof styles;
  arrow?: boolean;
  className?: string;
}) {
  const classes = buttonClasses(variant, className);
  const content = (
    <>
      {children}
      {arrow ? <ButtonArrow /> : null}
    </>
  );
  // Email, phone and outside links are plain anchors; pages on this site use Link.
  if (/^(mailto:|tel:|https?:)/.test(href)) {
    return (
      <a href={href} className={classes}>
        {content}
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {content}
    </Link>
  );
}
