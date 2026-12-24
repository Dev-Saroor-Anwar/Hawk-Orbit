"use client";

import { useEffect, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import type { TeamMember } from "@/lib/api";

import { TeamMemberForm } from "./team-member-form";

export function EditTeamMember({ id }: { id: number }) {
  const [member, setMember] = useState<TeamMember | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .getTeamMember(id)
      .then(setMember)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load this team member."));
  }, [id]);

  if (error) return <p role="alert" className="mx-auto max-w-3xl rounded-lg bg-red-50 px-4 py-3 text-red-800">{error}</p>;
  if (!member) return <p className="mx-auto max-w-3xl text-ink-muted">Loading…</p>;
  return <TeamMemberForm member={member} />;
}
