"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { API_URL } from "@/lib/api";

/**
 * Counts one view each time a page is shown: on first load, on every refresh and on
 * every move to another page. Sends only the page address; no cookie is set.
 */
export function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    fetch(`${API_URL}/visits`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname }),
      keepalive: true,
    }).catch(() => {
      // A missed count is not worth bothering the visitor about.
    });
  }, [pathname]);

  return null;
}
