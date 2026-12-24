import "server-only";

import { cacheLife } from "next/cache";

import { serverApiUrl, type SiteImages } from "./api";

/** Images chosen in the admin panel for fixed spots. Empty if the API is unreachable. */
export async function getSiteImages(): Promise<SiteImages> {
  "use cache";
  cacheLife("minutes");
  try {
    const response = await fetch(`${serverApiUrl()}/site-images`);
    if (!response.ok) return {};
    return (await response.json()) as SiteImages;
  } catch {
    return {};
  }
}
