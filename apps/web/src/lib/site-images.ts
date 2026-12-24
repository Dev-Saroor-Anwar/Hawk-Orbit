import "server-only";

import { API_REVALIDATE_SECONDS, serverApiUrl, type SiteImages } from "./api";

/** Images chosen in the admin panel for fixed spots. Empty if the API is unreachable. */
export async function getSiteImages(): Promise<SiteImages> {
  try {
    const response = await fetch(`${serverApiUrl()}/site-images`, { next: { revalidate: API_REVALIDATE_SECONDS } });
    if (!response.ok) return {};
    return (await response.json()) as SiteImages;
  } catch {
    return {};
  }
}
