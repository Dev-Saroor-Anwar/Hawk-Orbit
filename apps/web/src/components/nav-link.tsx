"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ComponentProps } from "react";

import { publicPath, splitLocale } from "@/i18n/config";

type Props = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

function ActiveLink({ href, ...props }: Props) {
  const pathname = publicPath(usePathname());
  // A language's home page is only current on itself; other links also cover their sub-pages.
  const active = splitLocale(href).path === "/" ? pathname === href : pathname.startsWith(href);
  return <Link href={href} aria-current={active ? "page" : undefined} {...props} />;
}

/**
 * A link marked aria-current on its own section. The current path is read inside
 * Suspense so pages with dynamic addresses, such as albums, can still be prerendered.
 */
export function NavLink(props: Props) {
  return (
    <Suspense fallback={<Link {...props} />}>
      <ActiveLink {...props} />
    </Suspense>
  );
}
