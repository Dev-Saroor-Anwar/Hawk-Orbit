"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import { mediaUrl, type TeamMember } from "@/lib/api";

import { DangerButton, SecondaryButton } from "./ui";

export function TeamList() {
  const [members, setMembers] = useState<TeamMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchMembers = useCallback(
    () =>
      adminApi
        .listTeam()
        .then(setMembers)
        .catch((err) => setError(err instanceof Error ? err.message : "Could not load team members.")),
    [],
  );

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  function load() {
    setError(null);
    fetchMembers();
  }

  async function remove(member: TeamMember) {
    setDeletingId(member.id);
    try {
      await adminApi.deleteTeamMember(member.id);
      setMembers((current) => current?.filter((m) => m.id !== member.id) ?? null);
      setNotice(`${member.name} was removed.`);
      setConfirmId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove this team member.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-navy-900">Team members</h1>
          <p className="mt-1 text-ink-muted">These people appear in the Our Team section of the website.</p>
        </div>
        <Link
          href="/admin/team/new"
          className="inline-flex min-h-11 items-center rounded-full bg-navy-900 px-5 text-sm font-semibold text-white hover:bg-navy-800"
        >
          Add team member
        </Link>
      </div>

      <div aria-live="polite" className="mt-6">
        {notice ? <p className="rounded-lg bg-white px-4 py-3 text-sm text-ink ring-1 ring-navy-900/10">{notice}</p> : null}
      </div>

      {error ? (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
          <SecondaryButton type="button" onClick={load}>
            Try again
          </SecondaryButton>
        </div>
      ) : null}

      {members === null && !error ? <p className="mt-8 text-ink-muted">Loading team members…</p> : null}

      {members?.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-navy-900/20 bg-white p-10 text-center">
          <h2 className="font-display text-xl font-extrabold text-navy-900">No team members yet</h2>
          <p className="mt-2 text-ink-muted">Add the first person and they will show on the homepage and About page.</p>
          <Link
            href="/admin/team/new"
            className="mt-6 inline-flex min-h-11 items-center rounded-full bg-navy-900 px-5 text-sm font-semibold text-white hover:bg-navy-800"
          >
            Add team member
          </Link>
        </div>
      ) : null}

      {members && members.length > 0 ? (
        <ul className="mt-6 grid gap-3">
          {members.map((member) => {
            const photo = mediaUrl(member.photo_url);
            const confirming = confirmId === member.id;
            return (
              <li key={member.id} className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-navy-900/10">
                <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-sky-100">
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo} alt="" className="size-full object-cover" />
                  ) : null}
                </div>
                <div className="min-w-0 flex-[1_1_220px]">
                  <p className="font-semibold text-ink">
                    {member.name}
                    {!member.is_published ? (
                      <span className="ml-2 rounded-full bg-sand px-2 py-0.5 text-xs font-medium text-ink-muted">Hidden</span>
                    ) : null}
                  </p>
                  <p className="text-sm text-ink-muted">{member.position || "No position"}</p>
                </div>
                {confirming ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-ink">Remove {member.name}? This can&apos;t be undone.</span>
                    <DangerButton type="button" onClick={() => remove(member)} disabled={deletingId === member.id}>
                      {deletingId === member.id ? "Removing…" : "Remove"}
                    </DangerButton>
                    <SecondaryButton type="button" onClick={() => setConfirmId(null)}>
                      Cancel
                    </SecondaryButton>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Link
                      href={`/admin/team/${member.id}`}
                      className="inline-flex min-h-11 items-center rounded-full border border-navy-900/20 px-5 text-sm font-semibold text-navy-900 hover:border-navy-900"
                    >
                      Edit
                    </Link>
                    <SecondaryButton type="button" onClick={() => setConfirmId(member.id)} aria-label={`Remove ${member.name}`}>
                      Remove
                    </SecondaryButton>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
