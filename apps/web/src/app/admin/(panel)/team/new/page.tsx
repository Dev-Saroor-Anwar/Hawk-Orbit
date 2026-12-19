import type { Metadata } from "next";

import { TeamMemberForm } from "@/components/admin/team-member-form";

export const metadata: Metadata = { title: "Add team member" };

export default function NewTeamMemberPage() {
  return <TeamMemberForm />;
}
