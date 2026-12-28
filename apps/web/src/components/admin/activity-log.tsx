"use client";

import { useCallback, useEffect, useState } from "react";

import { adminApi, PAGE_SIZE } from "@/lib/admin-api";
import type { AdminAccount } from "@/lib/api";

import { LoadError, TableSkeleton } from "./loading";
import { cardClass, Empty, Field, inputClass, PageHeading, Pager } from "./ui";
import { useLoad } from "./use-load";

const areas = [
  ["auth", "Signing in"],
  ["admins", "Admin accounts"],
  ["admin_students", "Students"],
  ["applications", "Applications & messages"],
  ["payments", "Payments"],
  ["courses", "Courses"],
  ["gallery", "Gallery and albums"],
  ["team", "Team members"],
  ["site_images", "Site images"],
  ["jobs", "Background jobs"],
];

const time = (value: string) =>
  new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function ActivityLog() {
  const [adminId, setAdminId] = useState<number | undefined>();
  const [area, setArea] = useState("");
  const [page, setPage] = useState(0);
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const load = useCallback(() => adminApi.listActivity({ adminId, area }, page), [adminId, area, page]);
  const { data, error, busy, reload } = useLoad(load, "Could not load the activity log.");

  useEffect(() => {
    // Only for the filter, so the log works without it.
    adminApi.listAdmins().then(setAdmins).catch(() => undefined);
  }, []);

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6">
      <PageHeading title="Activity log">
        What each admin did, newest first. Students and applicants appear by number only. Entries are kept for three years.
      </PageHeading>
      <div className={`flex flex-wrap gap-3 p-4 ${cardClass}`}>
        <Field label="Who" htmlFor="activity-admin">
          <select
            id="activity-admin"
            value={adminId ?? ""}
            onChange={(event) => {
              setAdminId(Number(event.target.value) || undefined);
              setPage(0);
            }}
            className={inputClass}
          >
            <option value="">Everyone</option>
            {admins.map((admin) => (
              <option key={admin.id} value={admin.id}>
                {admin.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="About" htmlFor="activity-area">
          <select
            id="activity-area"
            value={area}
            onChange={(event) => {
              setArea(event.target.value);
              setPage(0);
            }}
            className={inputClass}
          >
            <option value="">Everything</option>
            {areas.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {error ? <LoadError message={error} onRetry={reload} /> : null}
      {!data && !error ? <TableSkeleton label="Loading the activity log…" columns={3} minWidth="min-w-[560px]" /> : null}
      {data?.items.length === 0 && !error ? (
        adminId || area ? (
          <Empty title="Nothing matches">Choose Everyone and Everything to see the whole log.</Empty>
        ) : (
          <Empty title="No activity yet">Changes that admins make show up here.</Empty>
        )
      ) : null}
      {data && data.items.length > 0 ? (
        <div aria-busy={busy} className={`relative overflow-x-auto transition-opacity aria-busy:opacity-60 ${cardClass}`}>
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-navy-900/10 text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">When</th>
                <th scope="col" className="px-4 py-3 font-semibold">Who</th>
                <th scope="col" className="px-4 py-3 font-semibold">What</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((entry) => (
                <tr key={entry.id} className="border-b border-navy-900/5 align-top last:border-0">
                  <td className="px-4 py-3 whitespace-nowrap text-ink-muted tabular-nums">{time(entry.created_at)}</td>
                  <td className="px-4 py-3 text-ink">
                    {entry.admin_name}
                    {entry.admin_id === null ? <span className="block text-xs text-ink-muted">Account deleted</span> : null}
                  </td>
                  <td className="px-4 py-3 text-ink">
                    {entry.label}
                    {entry.detail ? <span className="block text-ink-muted">{entry.detail}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {data ? <Pager page={page} pageSize={PAGE_SIZE} total={data.total} label="Activity" busy={busy} onPage={setPage} /> : null}
    </div>
  );
}
