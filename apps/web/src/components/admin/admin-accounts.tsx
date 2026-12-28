"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { adminApi, errorMessage } from "@/lib/admin-api";
import { formatTimestamp, type AdminAccount, type AdminPasswordLink, type AdminRole } from "@/lib/api";

import { roleHint, roleLabel, useAdmin } from "./admin-context";
import { LoadError, RowsSkeleton } from "./loading";
import { Badge, cardClass, ConfirmButton, ErrorNote, Field, inputClass, linkClass, Notice, PageHeading, PrimaryButton, SecondaryButton } from "./ui";
import { useLoad } from "./use-load";

const roles = Object.keys(roleLabel) as AdminRole[];

function RoleSelect({ id, value }: { id: string; value: AdminRole }) {
  const [role, setRole] = useState(value);
  return (
    <Field label="Role" htmlFor={id} hint={roleHint[role]}>
      <select id={id} name="role" value={role} onChange={(event) => setRole(event.target.value as AdminRole)} className={inputClass}>
        {roles.map((option) => (
          <option key={option} value={option}>
            {roleLabel[option]}
          </option>
        ))}
      </select>
    </Field>
  );
}

/** The link that lets someone choose their password. It is shown once, to the owner who made it. */
function PasswordLinkBox({ link, onClose }: { link: AdminPasswordLink; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  // After the "#", the token never reaches server logs.
  const address = `${window.location.origin}/admin/set-password#${link.token}`;
  return (
    <div role="status" className="grid gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
      <p className="font-semibold">Send this link to {link.admin.name}</p>
      <p className="text-sm">
        They choose their own password with it, and then sign in with {link.admin.email}. It works once, for {link.hours} hours. Anyone who has the link can use it, so send it only to them. You won&rsquo;t see it again.
      </p>
      <div className="flex flex-wrap gap-2">
        <input readOnly value={address} aria-label={`Link for ${link.admin.name}`} onFocus={(event) => event.target.select()} className={`${inputClass} flex-[1_1_280px] font-mono text-sm`} />
        <PrimaryButton
          type="button"
          onClick={() =>
            navigator.clipboard.writeText(address).then(
              () => setCopied(true),
              () => undefined,
            )
          }
        >
          {copied ? "Copied" : "Copy link"}
        </PrimaryButton>
        <SecondaryButton type="button" onClick={onClose}>
          Close
        </SecondaryButton>
      </div>
    </div>
  );
}

function AddAdmin({ onAdded }: { onAdded: (link: AdminPasswordLink) => void }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError(null);
    try {
      const link = await adminApi.createAdmin({
        name: String(form.get("name")),
        email: String(form.get("email")),
        role: form.get("role") as AdminRole,
      });
      setOpen(false);
      onAdded(link);
    } catch (err) {
      setError(errorMessage(err, "Could not add this admin."));
    }
    setSaving(false);
  }

  if (!open) {
    return (
      <div>
        <PrimaryButton type="button" onClick={() => setOpen(true)}>
          Add an admin
        </PrimaryButton>
      </div>
    );
  }
  return (
    <form onSubmit={add} aria-label="Add an admin" className={`grid gap-5 p-5 sm:p-6 ${cardClass}`}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" htmlFor="new-admin-name">
          <input id="new-admin-name" name="name" required maxLength={120} autoFocus className={inputClass} />
        </Field>
        <Field label="Email" htmlFor="new-admin-email">
          <input id="new-admin-email" name="email" type="email" required className={inputClass} />
        </Field>
      </div>
      <RoleSelect id="new-admin-role" value="editor" />
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap gap-2">
        <PrimaryButton type="submit" disabled={saving}>
          {saving ? "Adding…" : "Add admin"}
        </PrimaryButton>
        <SecondaryButton type="button" onClick={() => setOpen(false)}>
          Cancel
        </SecondaryButton>
      </div>
    </form>
  );
}

function Account({
  account,
  onChange,
  onRemoved,
  onLink,
}: {
  account: AdminAccount;
  onChange: (account: AdminAccount, notice: string) => void;
  onRemoved: () => void;
  onLink: (link: AdminPasswordLink) => void;
}) {
  const { admin } = useAdmin();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMe = account.id === admin.id;

  async function act(work: () => Promise<unknown>) {
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    await act(async () => {
      onChange(
        await adminApi.updateAdmin(account.id, {
          name: String(form.get("name")),
          email: String(form.get("email")),
          role: form.get("role") as AdminRole,
        }),
        "Changes saved.",
      );
      setOpen(false);
    });
    setSaving(false);
  }

  const id = `admin-${account.id}`;
  return (
    <li className={`grid grid-cols-1 gap-5 p-5 ${cardClass}`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-[1_1_260px]">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
            {account.name}
            <Badge tone="plain">{roleLabel[account.role]}</Badge>
            {account.is_active ? null : <Badge tone="bad">Turned off</Badge>}
          </p>
          <p className="mt-1 truncate text-sm text-ink-muted">{account.email}</p>
          <p className="mt-1 text-sm text-ink-muted">
            {account.last_sign_in_at ? `Last signed in ${formatTimestamp(account.last_sign_in_at)}` : "Hasn't signed in yet"}, two-step sign-in {account.two_step_enabled ? "on" : "off"}
          </p>
        </div>
        {isMe ? (
          <Link href="/admin/account" className={`flex min-h-11 items-center text-sm ${linkClass}`}>
            This is you
          </Link>
        ) : (
          <SecondaryButton type="button" aria-expanded={open} aria-label={`${open ? "Close" : "Manage"} ${account.name}`} onClick={() => setOpen(!open)}>
            {open ? "Close" : "Manage"}
          </SecondaryButton>
        )}
      </div>
      {open ? (
        <div className="grid grid-cols-1 gap-6 border-t border-navy-900/10 pt-5">
          <form onSubmit={save} className="grid gap-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Name" htmlFor={`${id}-name`}>
                <input id={`${id}-name`} name="name" required maxLength={120} defaultValue={account.name} className={inputClass} />
              </Field>
              <Field label="Email" htmlFor={`${id}-email`}>
                <input id={`${id}-email`} name="email" type="email" required defaultValue={account.email} className={inputClass} />
              </Field>
            </div>
            <RoleSelect id={`${id}-role`} value={account.role} />
            <div>
              <PrimaryButton type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save changes"}
              </PrimaryButton>
            </div>
          </form>
          <div className="flex flex-wrap gap-2">
            <ConfirmButton
              label="New password link…"
              question={`Make a link for ${account.name} to choose a new password? Their current password stops working at once.`}
              confirmLabel="Make the link"
              busyLabel="Making it…"
              onConfirm={() => act(async () => onLink(await adminApi.newPasswordLink(account.id)))}
            />
            {account.two_step_enabled ? (
              <ConfirmButton
                label="Turn off two-step…"
                question={`Turn off two-step sign-in for ${account.name}? Only do this if they lost their phone and their recovery codes, and you are sure it is really them asking.`}
                confirmLabel="Turn it off"
                busyLabel="Turning off…"
                onConfirm={() => act(async () => onChange(await adminApi.resetTwoStep(account.id), `Two-step sign-in is off for ${account.name}.`))}
              />
            ) : null}
            <ConfirmButton
              key={String(account.is_active)}
              label={account.is_active ? "Turn account off…" : "Turn account on"}
              question={
                account.is_active
                  ? `Turn off ${account.name}'s account? They are signed out and can't sign in until you turn it on again.`
                  : `Let ${account.name} sign in again?`
              }
              confirmLabel={account.is_active ? "Turn off" : "Turn on"}
              busyLabel="Saving…"
              danger={account.is_active}
              onConfirm={() =>
                act(async () => {
                  const updated = await adminApi.updateAdmin(account.id, { is_active: !account.is_active });
                  onChange(updated, `${updated.name}'s account is ${updated.is_active ? "on" : "off"}.`);
                })
              }
            />
            <ConfirmButton
              label="Delete…"
              question={`Delete ${account.name}'s account? This can't be undone. What they did stays in the activity log.`}
              confirmLabel="Delete account"
              busyLabel="Deleting…"
              onConfirm={() =>
                act(async () => {
                  await adminApi.deleteAdmin(account.id);
                  onRemoved();
                })
              }
            />
          </div>
        </div>
      ) : null}
      <ErrorNote>{error}</ErrorNote>
    </li>
  );
}

export function AdminAccounts() {
  const { data, error, reload, setData } = useLoad(adminApi.listAdmins, "Could not load the admin accounts.");
  const [notice, setNotice] = useState<string | null>(null);
  const [link, setLink] = useState<AdminPasswordLink | null>(null);

  function showLink(made: AdminPasswordLink) {
    setNotice(null);
    setLink(made);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-6">
      <PageHeading title="Admin accounts">
        Who can sign in to this admin panel, and what they may do. Give everyone their own account, so the activity log shows who did what.
      </PageHeading>
      {link ? <PasswordLinkBox key={link.token} link={link} onClose={() => setLink(null)} /> : null}
      <AddAdmin
        onAdded={(made) => {
          setData((list) => [...list, made.admin].sort((a, b) => a.name.localeCompare(b.name)));
          showLink(made);
        }}
      />
      <Notice>{notice}</Notice>
      {error ? <LoadError message={error} onRetry={reload} /> : null}
      {!data && !error ? <RowsSkeleton label="Loading admin accounts…" rows={3} /> : null}
      {data ? (
        <ul className="grid gap-3">
          {data.map((account) => (
            <Account
              key={account.id}
              account={account}
              onLink={showLink}
              onChange={(updated, text) => {
                setData((list) => list.map((item) => (item.id === updated.id ? updated : item)));
                setNotice(text);
              }}
              onRemoved={() => {
                setData((list) => list.filter((item) => item.id !== account.id));
                setNotice(`${account.name}'s account was deleted.`);
              }}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
