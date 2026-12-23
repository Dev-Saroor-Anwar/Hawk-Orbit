"use client";

import { useState } from "react";

import { buttonClasses } from "@/components/button-link";

type Labels = Record<"download" | "downloading" | "downloadFailed" | "print" | "copy" | "copied", string>;

/** Download, print and copy-link buttons under a certificate. */
export function CertificateActions({ fileName, labels }: { fileName: string; labels: Labels }) {
  const [copied, setCopied] = useState(false);
  const [download, setDownload] = useState<"idle" | "working" | "failed">("idle");

  async function save() {
    const certificate = document.querySelector<HTMLElement>(".certificate");
    if (!certificate || download === "working") return;
    setDownload("working");
    try {
      const { certificatePdf } = await import("@/lib/certificate-pdf");
      const url = URL.createObjectURL(await certificatePdf(certificate));
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      // Some browsers read the file a moment after the click.
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setDownload("idle");
    } catch {
      setDownload("failed");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard access can be refused; the address bar still has the link.
    }
  }

  return (
    <div className="grid gap-3 print:hidden">
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={save} aria-disabled={download === "working"} className={buttonClasses("primary")}>
          <span aria-live="polite">{download === "working" ? labels.downloading : labels.download}</span>
        </button>
        <button type="button" onClick={() => window.print()} className={buttonClasses("secondary")}>
          {labels.print}
        </button>
        <button type="button" onClick={copy} className={buttonClasses("secondary")}>
          <span aria-live="polite">{copied ? labels.copied : labels.copy}</span>
        </button>
      </div>
      <p role="alert" className="text-center text-sm text-red-700 empty:hidden">
        {download === "failed" ? labels.downloadFailed : null}
      </p>
    </div>
  );
}
