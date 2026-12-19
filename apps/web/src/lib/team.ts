import "server-only";

import { cacheLife } from "next/cache";

import { API_URL, type TeamMember } from "./api";

/** Published team members for the public site. Returns an empty list if the API is unreachable. */
export async function getTeam(): Promise<TeamMember[]> {
  "use cache";
  cacheLife("minutes");
  try {
    const response = await fetch(`${API_URL}/team`);
    if (!response.ok) return [];
    return (await response.json()) as TeamMember[];
  } catch {
    return [];
  }
}
