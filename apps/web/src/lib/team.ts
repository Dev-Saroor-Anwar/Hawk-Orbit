import "server-only";

import { API_REVALIDATE_SECONDS, serverApiUrl, type TeamMember } from "./api";

/** Published team members for the public site. Returns an empty list if the API is unreachable. */
export async function getTeam(): Promise<TeamMember[]> {
  try {
    const response = await fetch(`${serverApiUrl()}/team`, { next: { revalidate: API_REVALIDATE_SECONDS } });
    if (!response.ok) return [];
    return (await response.json()) as TeamMember[];
  } catch {
    return [];
  }
}
