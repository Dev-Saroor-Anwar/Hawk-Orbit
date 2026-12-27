"use client";

import { useCallback, useEffect, useState } from "react";

import { adminApi, PAGE_SIZE, type Page } from "@/lib/admin-api";
import type { Application } from "@/lib/api";

import { DangerButton, Pager, SecondaryButton } from "./ui";

const filters = [
  { label: "All", value: "" },
  { label: "Students", value: "student" },
  { label: "Volunteers", value: "volunteer" },
  { label: "Mentors", value: "mentor" },
  { label: "Partners", value: "partner" },
  { label: "Contact messages", value: "contact" },
];

function sentOn(value: string) {
  return new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ApplicationList() {
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<Page<Application> | null>(null);
  const items = result?.items ?? null;
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchItems = useCallback(
    (filter: string, number: number) =>
      adminApi
        .listApplications(filter, number)
        .then((loaded) => {
          // Deleting the last entry of the last page leaves that page empty.
          if (loaded.items.length === 0 && number > 0) setPage(number - 1);
          else setResult(loaded);
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Could not load applications.")),
    [],
  );

  useEffect(() => {
    fetchItems(kind, page);
  }, [fetchItems, kind, page]);

  function choose(value: string) {
    setError(null);
    setResult(null);
    if (value === kind && page === 0) fetchItems(value, 0);
    setKind(value);
    setPage(0);
  }

  function turnTo(number: number) {
    setResult(null);
    setPage(number);
    window.scrollTo({ top: 0 });
  }

  function replace(updated: Application) {
    setResult(
      (current) =>
        current && {
          ...current,
          items: current.items.map((item) => (item.id === updated.id ? updated : item)),
          unread: current.unread + (updated.is_read ? -1 : 1),
        },
    );
  }

  async function toggleRead(item: Application) {
    setBusyId(item.id);
    try {
      replace(await adminApi.setApplicationRead(item.id, !item.is_read));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this application.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(item: Application) {
    setBusyId(item.id);
    try {
      await adminApi.deleteApplication(item.id);
      await fetchItems(kind, page);
      setNotice(`${item.name}'s ${item.kind === "contact" ? "message" : "application"} was deleted.`);
      setConfirmId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this application.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="font-display text-3xl font-extrabold text-navy-900">Applications and messages</h1>
      <p className="mt-1 text-ink-muted">
        Applications from the Get Involved page and messages from the Contact page. New ones are also emailed to the team when email is set up.
      </p>

      <div role="group" aria-label="Show applications from" className="mt-6 flex flex-wrap gap-2">
        {filters.map((filter) => (
          <button
            key={filter.value}
            type="button"
            aria-pressed={kind === filter.value}
            onClick={() => choose(filter.value)}
            className="min-h-11 rounded-full border border-navy-900/15 bg-white px-4 text-sm font-medium text-ink-muted transition hover:border-navy-900/40 hover:text-navy-900 active:scale-95 aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white"
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-4">
        {notice ? <p className="rounded-lg bg-white px-4 py-3 text-sm text-ink ring-1 ring-navy-900/10">{notice}</p> : null}
        {result && result.total > 0 ? (
          <p className="text-sm text-ink-muted">
            {result.total} {result.total === 1 ? "entry" : "entries"}, {result.unread} unread
          </p>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
          <SecondaryButton type="button" onClick={() => choose(kind)}>
            Try again
          </SecondaryButton>
        </div>
      ) : null}

      {items === null && !error ? <p className="mt-8 text-ink-muted">Loading applications…</p> : null}

      {items?.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-navy-900/20 bg-white p-10 text-center">
          <h2 className="font-display text-xl font-extrabold text-navy-900">Nothing here yet</h2>
          <p className="mt-2 text-ink-muted">When someone applies or sends a message from the website, it will show up here.</p>
        </div>
      ) : null}

      {items && items.length > 0 ? (
        <ul className="mt-4 grid gap-3">
          {items.map((item) => {
            const confirming = confirmId === item.id;
            const busy = busyId === item.id;
            return (
              <li
                key={item.id}
                className={`rounded-2xl bg-white p-5 ring-1 ${item.is_read ? "ring-navy-900/10" : "ring-2 ring-sky-500/60"}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      {item.name}
                      <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-navy-900">{item.kind_label}</span>
                      {!item.is_read ? (
                        <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-xs font-semibold text-white">New</span>
                      ) : null}
                    </p>
                    <p className="mt-1 text-sm text-ink-muted">
                      <a href={`mailto:${item.email}`} className="text-navy-900 underline decoration-sky-500 underline-offset-2">
                        {item.email}
                      </a>
                      {item.phone ? (
                        <>
                          {" · "}
                          <a href={`tel:${item.phone.replace(/\s/g, "")}`} className="hover:text-navy-900">
                            {item.phone}
                          </a>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <p className="text-sm text-ink-muted">
                    {sentOn(item.created_at)}
                    {item.emailed ? null : <span className="block text-right text-xs">Not emailed</span>}
                  </p>
                </div>

                {Object.keys(item.answers).length > 0 ? (
                  <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                    {Object.entries(item.answers).map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-ink-muted">{label}</dt>
                        <dd className="font-medium break-words text-ink">{value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {item.message ? (
                  <p className="mt-4 rounded-xl bg-sand/60 p-4 text-sm leading-relaxed whitespace-pre-line text-ink">{item.message}</p>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {confirming ? (
                    <>
                      <span className="text-sm text-ink">Delete this? It can&apos;t be undone.</span>
                      <DangerButton type="button" onClick={() => remove(item)} disabled={busy}>
                        {busy ? "Deleting…" : "Delete"}
                      </DangerButton>
                      <SecondaryButton type="button" onClick={() => setConfirmId(null)}>
                        Cancel
                      </SecondaryButton>
                    </>
                  ) : (
                    <>
                      <a
                        href={`mailto:${item.email}?subject=${encodeURIComponent(item.kind === "contact" ? "Re: your message to Hawk Orbit" : `Your ${item.kind_label.toLowerCase()} application to Hawk Orbit`)}`}
                        className="inline-flex min-h-11 items-center rounded-full bg-navy-900 px-5 text-sm font-semibold text-white hover:bg-navy-800"
                      >
                        Reply by email
                      </a>
                      <SecondaryButton type="button" onClick={() => toggleRead(item)} disabled={busy}>
                        {item.is_read ? "Mark as unread" : "Mark as read"}
                      </SecondaryButton>
                      <SecondaryButton type="button" onClick={() => setConfirmId(item.id)} aria-label={`Delete ${item.name}'s ${item.kind === "contact" ? "message" : "application"}`}>
                        Delete
                      </SecondaryButton>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      {result ? <Pager page={page} pageSize={PAGE_SIZE} total={result.total} label="Applications" onPage={turnTo} /> : null}
    </div>
  );
}
