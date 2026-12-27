"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { adminApi } from "@/lib/admin-api";
import { mediaUrl, photoAlt, type GalleryPhoto } from "@/lib/api";

import { AlbumSelect } from "../albums/album-select";
import { FormSkeleton, LoadError } from "../loading";
import { DangerButton, Field, inputClass, PrimaryButton, SecondaryButton } from "../ui";
import { CategorySelect } from "./category-select";
import { ImageEditor } from "../image-editor";
import { useCategories } from "./use-categories";

export function EditPhoto({ id }: { id: number }) {
  const router = useRouter();
  const { categories, error: categoriesError, reload: reloadCategories } = useCategories();
  const [photo, setPhoto] = useState<GalleryPhoto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editingImage, setEditingImage] = useState(false);
  const [imageNotice, setImageNotice] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .getPhoto(id)
      .then(setPhoto)
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Could not load this photo."));
  }, [id, attempt]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    for (const key of ["is_featured", "is_published"]) form.set(key, form.get(key) ? "true" : "false");
    if (!form.get("category_id")) form.delete("category_id");
    if (!form.get("taken_on")) form.delete("taken_on");
    if (!form.get("album_id")) form.delete("album_id");
    setSaving(true);
    setError(null);
    try {
      await adminApi.updatePhoto(id, form);
      router.push("/admin/gallery");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Please try again.");
      setSaving(false);
    }
  }

  async function onDelete() {
    setDeleting(true);
    try {
      await adminApi.deletePhoto(id);
      router.push("/admin/gallery");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this photo.");
      setDeleting(false);
    }
  }

  if (loadError || (categoriesError && !categories)) {
    return (
      <LoadError
        className="mx-auto max-w-5xl"
        message={loadError ?? categoriesError ?? ""}
        onRetry={() => {
          setLoadError(null);
          setAttempt((number) => number + 1);
          reloadCategories();
        }}
      />
    );
  }
  if (!photo || !categories) return <FormSkeleton label="Loading photo…" width="max-w-5xl" layout="photo" />;

  return (
    <form onSubmit={onSubmit} className="mx-auto grid max-w-5xl gap-8">
      <div>
        <Link href="/admin/gallery" className="text-sm font-semibold text-sky-600 hover:text-navy-900">
          ← Gallery
        </Link>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-navy-900">Edit photo</h1>
      </div>

      {editingImage ? (
        <ImageEditor
          imageUrl={photo.image_url}
          onClose={() => setEditingImage(false)}
          onSave={async (data) => {
            setPhoto(await adminApi.editPhotoImage(photo.id, data));
            setEditingImage(false);
            setImageNotice("Image saved. It shows on the website within a couple of minutes.");
          }}
        />
      ) : null}

      <div className={editingImage ? "grid gap-6" : "grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"}>
        {!editingImage ? (
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={photo.image_url}
              src={mediaUrl(photo.image_url) ?? ""}
              alt={photoAlt(photo)}
              width={photo.width}
              height={photo.height}
              className="h-auto w-full rounded-2xl bg-sky-100"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-ink-muted">
                {photo.width} × {photo.height} px
              </p>
              <SecondaryButton
                type="button"
                onClick={() => {
                  setImageNotice(null);
                  setEditingImage(true);
                }}
              >
                Edit image
              </SecondaryButton>
            </div>
            <p aria-live="polite" className={imageNotice ? "mt-3 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800" : "sr-only"}>
              {imageNotice}
            </p>
          </div>
        ) : null}

        <div className="grid content-start gap-6 rounded-2xl bg-white p-6 ring-1 ring-navy-900/10 sm:p-8">
          <Field label="Caption" htmlFor="caption" hint="A short line shown under the photo.">
            <input id="caption" name="caption" defaultValue={photo.caption} maxLength={200} className={inputClass} />
          </Field>
          <Field label="Description" htmlFor="description" optional hint="More detail, shown when the photo is opened.">
            <textarea id="description" name="description" defaultValue={photo.description} rows={3} maxLength={2000} className={inputClass} />
          </Field>
          <Field
            label="Alt text"
            htmlFor="alt_text"
            optional
            hint="Describes the photo for people using screen readers. If empty, the caption is used."
          >
            <input id="alt_text" name="alt_text" defaultValue={photo.alt_text} maxLength={250} className={inputClass} />
          </Field>
          <div className="grid gap-6 sm:grid-cols-2">
            <Field label="Category" htmlFor="category_id">
              <CategorySelect id="category_id" categories={categories} defaultValue={photo.category?.id} />
            </Field>
            <Field label="Album" htmlFor="album_id" optional>
              <AlbumSelect id="album_id" defaultValue={photo.album?.id} />
            </Field>
            <Field label="Programme" htmlFor="programme" optional>
              <input id="programme" name="programme" defaultValue={photo.programme ?? ""} maxLength={120} className={inputClass} />
            </Field>
            <Field label="Date taken" htmlFor="taken_on" optional>
              <input id="taken_on" name="taken_on" type="date" defaultValue={photo.taken_on ?? ""} className={inputClass} />
            </Field>
            <Field label="Display order" htmlFor="sort_order" hint="Lower numbers show first on the same date.">
              <input id="sort_order" name="sort_order" type="number" min={0} defaultValue={photo.sort_order} className={inputClass} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <input id="is_published" name="is_published" type="checkbox" defaultChecked={photo.is_published} className="mt-1 size-5 accent-navy-900" />
              <label htmlFor="is_published" className="text-sm">
                <span className="font-semibold text-ink">Show on the website</span>
              </label>
            </div>
            <div className="flex items-start gap-3">
              <input id="is_featured" name="is_featured" type="checkbox" defaultChecked={photo.is_featured} className="mt-1 size-5 accent-navy-900" />
              <label htmlFor="is_featured" className="text-sm">
                <span className="font-semibold text-ink">Feature on the homepage</span>
                <span className="block text-ink-muted">Up to 5 featured photos show there.</span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          <PrimaryButton type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </PrimaryButton>
          <Link href="/admin/gallery" className="inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold text-ink-muted hover:text-navy-900">
            Cancel
          </Link>
        </div>
        {confirmDelete ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink">Delete this photo? This can&apos;t be undone.</span>
            <DangerButton type="button" onClick={onDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete"}
            </DangerButton>
            <SecondaryButton type="button" onClick={() => setConfirmDelete(false)}>
              Cancel
            </SecondaryButton>
          </div>
        ) : (
          <SecondaryButton type="button" onClick={() => setConfirmDelete(true)}>
            Delete photo
          </SecondaryButton>
        )}
      </div>
    </form>
  );
}
