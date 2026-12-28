"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { adminApi, errorMessage } from "@/lib/admin-api";

import { NewPasswordFields, passwordsDiffer, readNewPassword } from "./new-password-fields";
import { cardClass, ErrorNote, PrimaryButton } from "./ui";

/** The page behind an owner's link. The token is after the "#", which browsers keep to themselves. */
export function SetPassword() {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = readNewPassword(new FormData(event.currentTarget));
    if (password === null) return setError(passwordsDiffer);
    setSaving(true);
    setError(null);
    try {
      await adminApi.setPassword(window.location.hash.slice(1), password);
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err, "Could not save the password."));
    }
    setSaving(false);
  }

  return (
    <div className={`w-full max-w-sm p-8 shadow-sm ${cardClass}`}>
      <Image src="/brand/hawk-orbit-logo.png" alt="Hawk Orbit" width={640} height={312} className="h-10 w-auto" />
      <h1 className="mt-8 font-display text-2xl font-extrabold text-navy-900">{saved ? "Your password is saved" : "Choose your admin password"}</h1>
      {saved ? (
        <Link href="/admin/login" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-navy-900 px-5 text-sm font-semibold text-white hover:bg-navy-800">
          Sign in with it
        </Link>
      ) : (
        <form onSubmit={save} className="mt-6 grid gap-5">
          <NewPasswordFields />
          <ErrorNote>{error}</ErrorNote>
          <PrimaryButton type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save password"}
          </PrimaryButton>
        </form>
      )}
    </div>
  );
}
