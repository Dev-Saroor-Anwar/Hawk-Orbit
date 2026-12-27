import "server-only";

import type { TeamMember } from "./api";
import { getList } from "./public-api";

/** Published team members for the public site. */
export async function getTeam(): Promise<TeamMember[]> {
  return (await getList<TeamMember[]>("/team")) ?? [];
}
