"use client";

import { useState } from "react";

import { adminApi, ApiError, type PaymentFilters } from "@/lib/admin-api";
import { waitForJob } from "@/lib/jobs";

import { SecondaryButton } from "./ui";

/** Makes the payments file in the background, then downloads it. */
export function ExportButton({ filters }: { filters: PaymentFilters }) {
  const [state, setState] = useState<"idle" | "working" | "retrying">("idle");
  const [error, setError] = useState<string | null>(null);

  async function download() {
    setState("working");
    setError(null);
    try {
      const job = await adminApi.exportPayments(filters);
      const finished = await waitForJob(job.id, (progress) => setState(progress.error ? "retrying" : "working"));
      if (finished.status === "failed") throw new Error(finished.error ?? "The file could not be made.");
      window.location.assign(adminApi.jobFileUrl(finished.id));
    } catch (err) {
      // Without private storage the server can't keep the file, so it is made while we wait.
      if (err instanceof ApiError && err.status === 503) window.location.assign(adminApi.paymentsExportUrl(filters));
      else setError(err instanceof Error ? err.message : "The file could not be made.");
    }
    setState("idle");
  }

  return (
    <div className="grid gap-1">
      <SecondaryButton type="button" onClick={download} disabled={state !== "idle"} aria-describedby="export-status" className="min-w-40">
        {state === "idle" ? "Download CSV" : "Preparing file…"}
      </SecondaryButton>
      <p id="export-status" aria-live="polite" className={`text-sm empty:hidden ${error ? "text-red-700" : "text-ink-muted"}`}>
        {error ?? (state === "retrying" ? "That didn’t work yet. Trying again soon." : null)}
      </p>
    </div>
  );
}
