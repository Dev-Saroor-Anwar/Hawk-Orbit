"use client";

import { useCallback, useEffect, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import { formatTimestamp, type Job } from "@/lib/api";

import { SecondaryButton } from "./ui";

const REFRESH_MS = 5000;

const statusLabel: Record<Job["status"], string> = { queued: "Waiting", running: "Working", done: "Done", failed: "Failed" };

const statusStyle: Record<Job["status"], string> = {
  queued: "bg-navy-900/5 text-ink-muted",
  running: "bg-sky-100 text-navy-900",
  done: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-800",
};

export function JobsAdmin() {
  const [failedOnly, setFailedOnly] = useState(true);
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setJobs(await adminApi.listJobs(failedOnly));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the jobs.");
    }
  }, [failedOnly]);

  const unfinished = jobs?.some((job) => job.status === "queued" || job.status === "running") ?? false;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the answer arrives
    void load();
  }, [load]);

  // Keep the list fresh while something is still going on.
  useEffect(() => {
    if (!unfinished) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [unfinished, load]);

  async function act(job: Job, action: () => Promise<unknown>) {
    setBusy(job.id);
    try {
      await action();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn’t work.");
    }
    setBusy(null);
  }

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6">
      <div>
        <h1 className="font-display text-3xl font-extrabold text-navy-900">Background jobs</h1>
        <p className="mt-1 max-w-2xl text-ink-muted">
          Emails, photo processing and exports run in the background. When one fails it is tried again by itself, and it only stays here as
          failed after several tries.
        </p>
      </div>

      <div role="group" aria-label="Which jobs to show" className="flex flex-wrap gap-2">
        {[true, false].map((failed) => (
          <SecondaryButton
            key={String(failed)}
            type="button"
            aria-pressed={failedOnly === failed}
            onClick={() => {
              if (failedOnly === failed) return;
              setJobs(null);
              setFailedOnly(failed);
            }}
            className="aria-pressed:border-navy-900 aria-pressed:bg-sky-100"
          >
            {failed ? "Failed" : "All recent"}
          </SecondaryButton>
        ))}
      </div>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
          <SecondaryButton type="button" onClick={() => void load()}>
            Try again
          </SecondaryButton>
        </div>
      ) : null}
      {jobs === null && !error ? <p className="text-ink-muted">Loading…</p> : null}
      {jobs?.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-navy-900/20 bg-white p-10 text-center text-ink-muted">
          {failedOnly ? "No failed jobs. Everything is working." : "No jobs in the last day."}
        </div>
      ) : null}
      {jobs && jobs.length > 0 ? (
        <ul className="grid gap-3">
          {jobs.map((job) => (
            <li key={job.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-5 ring-1 ring-navy-900/10">
              <div className="grid min-w-0 gap-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  {job.label}
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle[job.status]}`}>{statusLabel[job.status]}</span>
                </p>
                <p className="text-sm text-ink-muted">
                  Added {formatTimestamp(job.created_at)}
                  {job.attempts > 1 || job.error ? `, tried ${job.attempts} of ${job.max_attempts} times` : ""}
                  {job.next_try_at ? `, next try ${formatTimestamp(job.next_try_at)}` : ""}
                </p>
                {job.error ? <p className="text-sm break-words text-red-700">{job.error}</p> : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {job.status === "done" && job.has_file ? (
                  <a
                    href={adminApi.jobFileUrl(job.id)}
                    className="inline-flex min-h-11 items-center rounded-full border border-navy-900/20 px-5 text-sm font-semibold text-navy-900 hover:border-navy-900"
                  >
                    Download
                  </a>
                ) : null}
                {job.status === "failed" ? (
                  <>
                    <SecondaryButton type="button" disabled={busy !== null} onClick={() => act(job, () => adminApi.retryJob(job.id))} aria-label={`Try again: ${job.label}`}>
                      Try again
                    </SecondaryButton>
                    <SecondaryButton type="button" disabled={busy !== null} onClick={() => act(job, () => adminApi.dismissJob(job.id))} aria-label={`Remove from the list: ${job.label}`}>
                      Remove
                    </SecondaryButton>
                  </>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
