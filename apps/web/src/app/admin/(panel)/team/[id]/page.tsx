import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EditTeamMember } from "@/components/admin/edit-team-member";

export const metadata: Metadata = { title: "Edit team member" };

async function EditFromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const memberId = Number(id);
  if (!Number.isInteger(memberId) || memberId <= 0) notFound();
  return <EditTeamMember id={memberId} />;
}

export default function EditTeamMemberPage({ params }: PageProps<"/admin/team/[id]">) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-3xl text-ink-muted">Loading…</p>}>
      <EditFromParams params={params} />
    </Suspense>
  );
}
