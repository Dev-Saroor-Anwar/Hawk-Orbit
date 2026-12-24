"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { adminApi } from "@/lib/admin-api";
import { mediaUrl, type TeamMember } from "@/lib/api";

import { Field, inputClass, PrimaryButton, SecondaryButton } from "./ui";

const MAX_PHOTO_MB = 8;

export function TeamMemberForm({ member }: { member?: TeamMember }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(mediaUrl(member?.photo_url ?? null));
  const [removePhoto, setRemovePhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function onPhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      setError(`Photo must be smaller than ${MAX_PHOTO_MB} MB.`);
      event.target.value = "";
      return;
    }
    setError(null);
    setRemovePhoto(false);
    setPreview(URL.createObjectURL(file));
  }

  function clearPhoto() {
    if (fileInput.current) fileInput.current.value = "";
    setPreview(null);
    setRemovePhoto(Boolean(member?.photo_url));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    if (!name) {
      setNameError("Enter a name.");
      return;
    }
    setNameError(null);

    form.set("is_published", form.get("is_published") ? "true" : "false");
    const photo = form.get("photo");
    if (photo instanceof File && photo.size === 0) form.delete("photo");
    if (removePhoto) form.set("remove_photo", "true");

    setSubmitting(true);
    setError(null);
    try {
      if (member) await adminApi.updateTeamMember(member.id, form);
      else await adminApi.createTeamMember(form);
      router.push("/admin/team");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto grid max-w-3xl gap-8">
      <div>
        <Link href="/admin/team" className="text-sm font-semibold text-sky-600 hover:text-navy-900">
          ← Team members
        </Link>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-navy-900">
          {member ? `Edit ${member.name}` : "Add team member"}
        </h1>
      </div>

      <div className="grid gap-6 rounded-2xl bg-white p-6 ring-1 ring-navy-900/10 sm:p-8">
        <Field label="Name" htmlFor="name">
          <input
            id="name"
            name="name"
            defaultValue={member?.name}
            maxLength={120}
            required
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? "name-error" : undefined}
            className={inputClass}
          />
          {nameError ? (
            <p id="name-error" className="text-sm text-red-700">
              {nameError}
            </p>
          ) : null}
        </Field>

        <Field label="Position" htmlFor="position" optional hint="For example: Founder, Mentor or Volunteer Lead.">
          <input id="position" name="position" defaultValue={member?.position ?? ""} maxLength={120} className={inputClass} />
        </Field>

        <Field label="Description" htmlFor="description" hint="A few lines about who they are and what they do at Hawk Orbit.">
          <textarea
            id="description"
            name="description"
            defaultValue={member?.description}
            rows={5}
            maxLength={2000}
            className={inputClass}
          />
        </Field>

        <div className="grid gap-3">
          <p className="text-sm font-semibold text-ink">
            Photo <span className="font-normal text-ink-muted">(optional)</span>
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <div className="aspect-[4/5] w-32 overflow-hidden rounded-xl bg-sky-100">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Photo preview" className="size-full object-cover" />
              ) : null}
            </div>
            <div className="grid gap-2">
              <label
                htmlFor="photo"
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-navy-900/20 bg-white px-5 text-sm font-semibold text-navy-900 hover:border-navy-900 focus-within:outline-2 focus-within:outline-sky-500"
              >
                {preview ? "Change photo" : "Choose photo"}
                <input
                  ref={fileInput}
                  id="photo"
                  name="photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={onPhotoChange}
                  className="sr-only"
                />
              </label>
              {preview ? (
                <SecondaryButton type="button" onClick={clearPhoto}>
                  Remove photo
                </SecondaryButton>
              ) : null}
              <p className="text-sm text-ink-muted">JPG, PNG or WebP, up to {MAX_PHOTO_MB} MB. A portrait photo works best.</p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Display order" htmlFor="sort_order" hint="Lower numbers show first.">
            <input
              id="sort_order"
              name="sort_order"
              type="number"
              min={0}
              step={1}
              defaultValue={member?.sort_order ?? 0}
              className={inputClass}
            />
          </Field>
          <div className="flex items-start gap-3 pt-7">
            <input
              id="is_published"
              name="is_published"
              type="checkbox"
              defaultChecked={member?.is_published ?? true}
              className="mt-1 size-5 accent-navy-900"
            />
            <label htmlFor="is_published" className="text-sm">
              <span className="font-semibold text-ink">Show on the website</span>
              <span className="block text-ink-muted">Untick to keep them hidden for now.</span>
            </label>
          </div>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <PrimaryButton type="submit" disabled={submitting}>
          {submitting ? "Saving…" : member ? "Save changes" : "Add team member"}
        </PrimaryButton>
        <Link
          href="/admin/team"
          className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-ink-muted hover:text-navy-900"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
