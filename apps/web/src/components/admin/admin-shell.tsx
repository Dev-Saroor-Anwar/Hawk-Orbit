"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { adminApi, ApiError, type Admin } from "@/lib/admin-api";

import { LoadError, ShellSkeleton } from "./loading";

const sections = [
  { label: "Visits", href: "/admin/visits" },
  { label: "Applications & messages", href: "/admin/applications" },
  { label: "Courses", href: "/admin/courses" },
  { label: "Payments", href: "/admin/payments" },
  { label: "Site images", href: "/admin/site-images" },
  { label: "Gallery", href: "/admin/gallery" },
  { label: "Albums", href: "/admin/albums" },
  { label: "Team members", href: "/admin/team" },
  { label: "Background jobs", href: "/admin/jobs" },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    adminApi
      .me()
      .then(setAdmin)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.replace("/admin/login");
        else setError(err instanceof Error ? err.message : "Could not load the admin panel.");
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

  if (!admin) return <ShellSkeleton />;

  return (
    <div className="flex flex-1 flex-wrap">
      <aside className="w-full border-b border-navy-900/10 bg-white md:w-64 md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-4 p-5 md:block">
          <Link href="/admin/team" aria-label="Admin home">
            <Image src="/brand/hawk-orbit-logo.png" alt="Hawk Orbit" width={640} height={312} className="h-9 w-auto" />
          </Link>
          <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase md:mt-3">Admin panel</p>
        </div>
        <nav aria-label="Admin" className="px-3 pb-3">
          <ul className="flex flex-wrap gap-1 md:flex-col md:flex-nowrap">
            {sections.map((section) => (
              <li key={section.href}>
                <Link
                  href={section.href}
                  aria-current={pathname.startsWith(section.href) ? "page" : undefined}
                  className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-ink-muted hover:bg-sky-50 hover:text-navy-900 aria-[current=page]:bg-sky-100 aria-[current=page]:text-navy-900"
                >
                  {section.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-x-4 border-t border-navy-900/10 px-5 py-2 text-sm md:block md:p-5">
          <div className="min-w-0">
            <p className="font-medium text-ink">{admin.name}</p>
            <p className="truncate text-ink-muted max-md:hidden">{admin.email}</p>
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
      </aside>
      <main className="min-w-0 flex-[999_1_560px] p-5 sm:p-8 lg:p-10">{children}</main>
    </div>
  );
}
