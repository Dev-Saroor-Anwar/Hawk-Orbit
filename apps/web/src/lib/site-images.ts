import "server-only";

import type { SiteImages } from "./api";
import { getList } from "./public-api";

/** Images chosen in the admin panel for fixed spots. Spots without one are left out. */
export async function getSiteImages(): Promise<SiteImages> {
  return (await getList<SiteImages>("/site-images")) ?? {};
}
