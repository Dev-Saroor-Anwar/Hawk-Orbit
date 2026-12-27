import "server-only";

import { API_REVALIDATE_SECONDS, serverApiUrl } from "./api";

/** The API couldn't be reached or answered with an error, which is not the same as "nothing there". */
export class ApiUnavailable extends Error {
  constructor(path: string, reason: string) {
    super(`The API did not answer ${path}: ${reason}`);
    this.name = "ApiUnavailable";
  }
}

async function read<T>(path: string): Promise<T | null> {
  let response: Response;
  try {
    response = await fetch(`${serverApiUrl()}${path}`, { next: { revalidate: API_REVALIDATE_SECONDS } });
  } catch (error) {
    throw new ApiUnavailable(path, error instanceof Error ? error.message : "no connection");
  }
  // 422 is an address that can't belong to anything, such as a code of the wrong length.
  if (response.status === 404 || response.status === 422) return null;
  if (!response.ok) throw new ApiUnavailable(path, `status ${response.status}`);
  return (await response.json()) as T;
}

/** One item, or null if it doesn't exist or is hidden. Throws ``ApiUnavailable`` in an outage, which shows the error page. */
export const getItem = read;

/**
 * A list for a page that is built ahead of time. In an outage on the live site this throws, so
 * Next.js keeps showing the last good copy of the page. While building, and in development, there
 * is no earlier copy and a throw would stop the build, so it returns null: "not known".
 */
export async function getList<T>(path: string): Promise<T | null> {
  try {
    return await read<T>(path);
  } catch (error) {
    const building = process.env.NEXT_PHASE === "phase-production-build";
    if (building || process.env.NODE_ENV === "development") {
      console.warn(error instanceof Error ? error.message : error);
      return null;
    }
    throw error;
  }
}
