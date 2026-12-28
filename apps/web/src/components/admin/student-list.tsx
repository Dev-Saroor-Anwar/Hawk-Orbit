"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, type FormEvent } from "react";

import { adminApi, PAGE_SIZE } from "@/lib/admin-api";
import { formatTimestamp, type StudentStatus } from "@/lib/api";

import { LoadError, TableSkeleton } from "./loading";
import { StudentBadge, statusLabel } from "./student-badge";
import { cardClass, Empty, Field, inputClass, linkClass, PageHeading, Pager, SecondaryButton } from "./ui";
import { useLoad } from "./use-load";

const statuses = Object.keys(statusLabel) as StudentStatus[];

export function StudentList() {
  const router = useRouter();
  // The filters are in the address, so going back from a student shows the same list.
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const status = statuses.find((value) => value === params.get("status"));
  const page = Math.max(0, Math.floor(Number(params.get("page")) || 1) - 1);

  const load = useCallback(() => adminApi.listStudents({ q, status }, page), [q, status, page]);
  const { data, error, busy, reload } = useLoad(load, "Could not load students.");

  function show(filters: { q: string; status?: string; page?: number }) {
    const next = new URLSearchParams();
    if (filters.q) next.set("q", filters.q);
    if (filters.status) next.set("status", filters.status);
    if (filters.page) next.set("page", String(filters.page + 1));
    router.replace(next.size ? `/admin/students?${next}` : "/admin/students", { scroll: false });
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    show({ q: String(new FormData(event.currentTarget).get("q") ?? "").trim(), status });
  }

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6">
      <PageHeading title="Students">
        Everyone with an account on the website. Open a student to correct their details, block them or delete their account.
      </PageHeading>

      <div className={`flex flex-wrap items-end gap-3 p-4 ${cardClass}`}>
        <form key={q} onSubmit={search} role="search" className="flex flex-[1_1_300px] items-end gap-2">
          <div className="flex-1">
            <Field label="Search" htmlFor="student-search">
              <input id="student-search" name="q" type="search" defaultValue={q} placeholder="Name, email or parent's email" className={inputClass} />
            </Field>
          </div>
          <SecondaryButton type="submit">Search</SecondaryButton>
        </form>
        <Field label="Show" htmlFor="student-status">
          <select id="student-status" value={status ?? ""} onChange={(event) => show({ q, status: event.target.value })} className={inputClass}>
            <option value="">All students</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {statusLabel[value]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {error ? <LoadError message={error} onRetry={reload} /> : null}
      {!data && !error ? <TableSkeleton label="Loading students…" columns={5} minWidth="min-w-[680px]" /> : null}
      {data?.items.length === 0 && !error ? (
        q || status ? (
          <Empty title="No students match">Try part of the name or email, or show all students.</Empty>
        ) : page > 0 ? (
          <Empty title="Nothing on this page">
            <Link href="/admin/students" className={linkClass}>
              Go to the first page
            </Link>
          </Empty>
        ) : (
          <Empty title="No students yet">When someone makes an account on the website, they show up here.</Empty>
        )
      ) : null}
      {data && data.items.length > 0 ? (
        <div aria-busy={busy} className={`relative overflow-x-auto transition-opacity aria-busy:opacity-60 ${cardClass}`}>
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-navy-900/10 text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Student</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                <th scope="col" className="px-4 py-3 font-semibold">Joined</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Courses</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Certificates</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((student) => (
                <tr key={student.id} className="relative border-b border-navy-900/5 last:border-0 hover:bg-sky-50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/students/${student.id}`} className="font-medium text-ink after:absolute after:inset-0">
                      {student.name}
                    </Link>
                    <p className="text-ink-muted">{student.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StudentBadge status={student.status} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-ink-muted">{formatTimestamp(student.joined_at)}</td>
                  <td className="px-4 py-3 text-right text-ink tabular-nums">{student.course_count}</td>
                  <td className="px-4 py-3 text-right text-ink tabular-nums">{student.certificate_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {data ? <Pager page={page} pageSize={PAGE_SIZE} total={data.total} label="Students" busy={busy} onPage={(number) => show({ q, status, page: number })} /> : null}
    </div>
  );
}
