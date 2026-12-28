"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { adminApi, ApiError, errorMessage } from "@/lib/admin-api";
import type { Admin, AdminRole } from "@/lib/api";

import { AdminContext, roleAllows, roleLabel } from "./admin-context";
import { LoadError, ShellSkeleton } from "./loading";
import { Empty } from "./ui";

type Section = { label: string; href: string; role?: AdminRole };

/** ``role`` is the least an admin needs to see a page. Everyone sees the ones without it. */
const groups: { label?: string; sections: Section[] }[] = [
  { sections: [{ label: "Overview", href: "/admin" }] },
  {
    label: "People",
    sections: [
      { label: "Students", href: "/admin/students", role: "manager" },
      { label: "Applications & messages", href: "/admin/applications", role: "manager" },
      { label: "Payments", href: "/admin/payments", role: "manager" },
    ],
  },
  {
    label: "Website",
    sections: [
      { label: "Courses", href: "/admin/courses" },
      { label: "Gallery", href: "/admin/gallery" },
      { label: "Albums", href: "/admin/albums" },
      { label: "Team members", href: "/admin/team" },
      { label: "Site images", href: "/admin/site-images" },
      { label: "Visits", href: "/admin/visits" },
    ],
  },
  {
    label: "Admin",
    sections: [
      { label: "My account", href: "/admin/account" },
      { label: "Admin accounts", href: "/admin/admins", role: "owner" },
      { label: "Activity log", href: "/admin/activity", role: "owner" },
      { label: "Background jobs", href: "/admin/jobs" },
    ],
  },
];

function isCurrent(pathname: string, href: string): boolean {
  return pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
}

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Only for phones: the page the menu was opened on, so that it closes on the next one.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const context = useMemo(() => (admin ? { admin, setAdmin } : null), [admin]);

  useEffect(() => {
    adminApi
      .me()
      .then(setAdmin)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.replace("/admin/login");
        else setError(errorMessage(err, "Could not load the admin panel."));
      });
  }, [router, attempt]);

  async function signOut() {
    await adminApi.logout().catch(() => undefined);
    router.replace("/admin/login");
  }

  if (error) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">
        <LoadError
          className="max-w-xl"
          message={error}
          onRetry={() => {
            setError(null);
            setAttempt((number) => number + 1);
          }}
        />
      </main>
    );
  }

  if (!admin || !context) return <ShellSkeleton />;

  const visible = groups
    .map((group) => ({ ...group, sections: group.sections.filter((section) => !section.role || roleAllows(admin.role, section.role)) }))
    .filter((group) => group.sections.length > 0);
  const here = groups.flatMap((group) => group.sections).find((section) => isCurrent(pathname, section.href));
  const allowed = !here?.role || roleAllows(admin.role, here.role);

  return (
    <AdminContext value={context}>
      <div className="flex flex-1 flex-wrap max-[815px]:content-start">
        <aside className="w-full border-b border-navy-900/10 bg-white md:w-64 md:border-r md:border-b-0">
          <div className="flex items-center justify-between gap-4 p-5 md:block">
            <Link href="/admin" aria-label="Admin home">
              <Image src="/brand/hawk-orbit-logo.png" alt="Hawk Orbit" width={640} height={312} className="h-9 w-auto" />
            </Link>
            <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase max-md:hidden md:mt-3">Admin panel</p>
            <button
              type="button"
              aria-expanded={open}
              aria-controls="admin-menu"
              onClick={() => setOpenOn(open ? null : pathname)}
              className="min-h-11 rounded-full border border-navy-900/20 px-5 text-sm font-semibold text-navy-900 md:hidden"
            >
              {open ? "Close menu" : "Menu"}
            </button>
          </div>
          <div id="admin-menu" className={open ? "" : "max-md:hidden"}>
            <nav aria-label="Admin" className="grid gap-4 px-3 pb-3 max-md:grid-cols-2">
              {visible.map((group) => (
                <div key={group.label ?? ""} className={group.label ? "" : "max-md:col-span-2"}>
                  {group.label ? <h2 className="px-3 pb-1 text-xs font-semibold text-ink-muted">{group.label}</h2> : null}
                  <ul className="grid gap-0.5">
                    {group.sections.map((section) => (
                      <li key={section.href}>
                        <Link
                          href={section.href}
                          aria-current={isCurrent(pathname, section.href) ? "page" : undefined}
                          className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-ink hover:bg-sky-50 hover:text-navy-900 md:min-h-10 aria-[current=page]:bg-sky-100 aria-[current=page]:text-navy-900"
                        >
                          {section.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
            <div className="flex flex-wrap items-center justify-between gap-x-4 border-t border-navy-900/10 px-5 py-2 text-sm md:block md:p-5">
              <div className="min-w-0">
                <p className="font-medium text-ink">{admin.name}</p>
                <p className="text-ink-muted">{roleLabel[admin.role]}</p>
              </div>
              <div className="flex gap-4 md:mt-3">
                <button type="button" onClick={signOut} className="min-h-11 font-semibold text-sky-600 hover:text-navy-900">
                  Sign out
                </button>
                <Link href="/" className="flex min-h-11 items-center text-ink-muted hover:text-navy-900">
                  View site
                </Link>
              </div>
            </div>
          </div>
        </aside>
        <main className="min-w-0 flex-[999_1_560px] p-5 sm:p-8 lg:p-10">
          {allowed ? (
            children
          ) : (
            <Empty title="Your role doesn't include this page">Ask an owner of the admin panel if you need it.</Empty>
          )}
        </main>
      </div>
    </AdminContext>
  );
}
