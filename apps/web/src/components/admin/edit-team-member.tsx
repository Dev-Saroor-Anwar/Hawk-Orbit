"use client";

import { useEffect, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import type { TeamMember } from "@/lib/api";

import { FormSkeleton, LoadError } from "./loading";
import { TeamMemberForm } from "./team-member-form";

export function EditTeamMember({ id }: { id: number }) {
  const [member, setMember] = useState<TeamMember | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    adminApi
      .getTeamMember(id)
      .then(setMember)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load this team member."));
  }, [id, attempt]);

  if (error) {
    return (
      <LoadError
        className="mx-auto max-w-3xl"
        message={error}
        onRetry={() => {
          setError(null);
          setAttempt((number) => number + 1);
        }}
      />
    );
  }
  if (!member) return <FormSkeleton label="Loading team member…" width="max-w-3xl" />;
  return <TeamMemberForm member={member} />;
}
