import type { Metadata } from "next";

import { TeamList } from "@/components/admin/team-list";

export const metadata: Metadata = { title: "Team members" };

export default function AdminTeamPage() {
  return <TeamList />;
}
