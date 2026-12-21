"use client";

import { useState } from "react";

import { buttonClasses } from "@/components/button-link";

/** Print and copy-link buttons under a certificate. */
export function CertificateActions({ labels }: { labels: { print: string; copy: string; copied: string } }) {
  const [copied, setCopied] = useState(false);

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
    <div className="flex flex-wrap justify-center gap-3 print:hidden">
      <button type="button" onClick={() => window.print()} className={buttonClasses("primary")}>
        {labels.print}
      </button>
      <button type="button" onClick={copy} className={buttonClasses("secondary")}>
        <span aria-live="polite">{copied ? labels.copied : labels.copy}</span>
      </button>
    </div>
  );
}
