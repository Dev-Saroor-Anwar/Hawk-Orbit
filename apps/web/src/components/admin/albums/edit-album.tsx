"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { adminApi } from "@/lib/admin-api";
import { mediaUrl, photoAlt, type GalleryAlbumDetail } from "@/lib/api";

import { FormSkeleton, LoadError } from "../loading";
import { DangerButton, Field, inputClass, PrimaryButton, SecondaryButton } from "../ui";
import { PhotoMultiPicker } from "./photo-multi-picker";

const linkButton =
  "inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500";

/** The album's details as form data, for a full-replace update. */
function detailsForm(album: GalleryAlbumDetail, coverPhotoId: number | null): FormData {
  const form = new FormData();
  form.set("title", album.title);
  form.set("description", album.description);
  if (album.event_date) form.set("event_date", album.event_date);
  if (coverPhotoId !== null) form.set("cover_photo_id", String(coverPhotoId));
  form.set("is_published", album.is_published ? "true" : "false");
  form.set("sort_order", String(album.sort_order));
  return form;
}

export function EditAlbum({ id }: { id: number }) {
  const router = useRouter();
  const [album, setAlbum] = useState<GalleryAlbumDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyPhoto, setBusyPhoto] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    adminApi
      .getAlbum(id)
      .then(setAlbum)
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Could not load this album."));
  }, [id, attempt]);

  function done(updated: GalleryAlbumDetail, message: string) {
    setAlbum(updated);
    setError(null);
    setNotice(`${message} Changes show on the website within a couple of minutes.`);
  }

  async function run(action: () => Promise<GalleryAlbumDetail>, message: string, photoId: number | null = null) {
    setBusyPhoto(photoId);
    setNotice(null);
    try {
      done(await action(), message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusyPhoto(null);
    }
  }

  async function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!album) return;
    const form = new FormData(event.currentTarget);
    form.set("is_published", form.get("is_published") ? "true" : "false");
    if (!form.get("event_date")) form.delete("event_date");
    if (album.cover_photo_id !== null) form.set("cover_photo_id", String(album.cover_photo_id));
    setSaving(true);
    await run(() => adminApi.updateAlbum(id, form), "Album saved.");
    setSaving(false);
  }

  async function onDelete() {
    setDeleting(true);
    try {
      await adminApi.deleteAlbum(id);
      router.push("/admin/albums");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete this album.");
      setDeleting(false);
    }
  }

  if (loadError) {
    return (
      <LoadError
        className="mx-auto max-w-6xl"
        message={loadError}
        onRetry={() => {
          setLoadError(null);
          setAttempt((number) => number + 1);
        }}
      />
    );
  }
  if (!album) return <FormSkeleton label="Loading album…" width="max-w-6xl" layout="album" />;

  const coverId = album.cover?.id ?? null;

  return (
    <div className="mx-auto grid max-w-6xl gap-8">
      <div>
        <Link href="/admin/albums" className="text-sm font-semibold text-sky-600 hover:text-navy-900">
          ← Albums
        </Link>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-navy-900">{album.title}</h1>
        {album.is_published && album.photo_count > 0 ? (
          <a href={`/gallery/albums/${album.slug}`} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm text-sky-600 hover:text-navy-900">
            View on the website <span className="sr-only">(opens in a new tab)</span>
          </a>
        ) : (
          <p className="mt-1 text-sm text-ink-muted">
            {album.is_published ? "Shows on the website once it has a photo." : "Hidden from the website."}
          </p>
        )}
      </div>

      <form key={album.title + album.description + album.event_date + album.is_published} onSubmit={onSave} aria-label="Album details" className="grid gap-6 rounded-2xl bg-white p-6 ring-1 ring-navy-900/10 sm:p-8">
        <div className="grid items-start gap-6 sm:grid-cols-[2fr_1fr_1fr]">
          <Field label="Title" htmlFor="title">
            <input id="title" name="title" required maxLength={120} defaultValue={album.title} className={inputClass} />
          </Field>
          <Field label="Date" htmlFor="event_date" optional>
            <input id="event_date" name="event_date" type="date" defaultValue={album.event_date ?? ""} className={inputClass} />
          </Field>
          <Field label="Display order" htmlFor="sort_order" hint="Lower shows first on the same date.">
            <input id="sort_order" name="sort_order" type="number" min={0} defaultValue={album.sort_order} className={inputClass} />
          </Field>
        </div>
        <Field label="Description" htmlFor="description" optional hint="Shown at the top of the album page.">
          <textarea id="description" name="description" rows={3} maxLength={2000} defaultValue={album.description} className={inputClass} />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <input id="is_published" name="is_published" type="checkbox" defaultChecked={album.is_published} className="mt-1 size-5 accent-navy-900" />
            <label htmlFor="is_published" className="text-sm font-semibold text-ink">
              Show on the website
            </label>
          </div>
          <PrimaryButton type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save details"}
          </PrimaryButton>
        </div>
      </form>

      <p aria-live="polite" className={notice ? "rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800" : "sr-only"}>
        {notice}
      </p>
      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      <section aria-labelledby="album-photos-heading" className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="album-photos-heading" className="font-display text-xl font-extrabold text-navy-900">
              Photos <span className="font-sans text-base font-normal text-ink-muted">{album.photo_count}</span>
            </h2>
            <p className="text-sm text-ink-muted">The cover shows on the album card. Without a chosen cover, the first photo is used.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <SecondaryButton type="button" onClick={() => setPicking(true)}>
              Add from gallery
            </SecondaryButton>
            <Link href={`/admin/gallery/upload?album=${album.id}`} className={`${linkButton} bg-navy-900 text-white hover:bg-navy-800`}>
              Upload to this album
            </Link>
          </div>
        </div>

        {album.photos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-navy-900/20 bg-white p-10 text-center">
            <p className="font-semibold text-ink">No photos in this album yet</p>
            <p className="mt-1 text-sm text-ink-muted">Upload new photos straight into it, or add ones already in the gallery.</p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {album.photos.map((photo) => {
              const isCover = photo.id === coverId;
              const busy = busyPhoto === photo.id;
              return (
                <li key={photo.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-navy-900/10">
                  <Link href={`/admin/gallery/${photo.id}`} className="relative block aspect-[4/3] bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-500" aria-label={`Edit photo: ${photo.caption || photoAlt(photo)}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mediaUrl(photo.thumb_url) ?? ""} alt={photoAlt(photo)} loading="lazy" className={`size-full object-cover ${busy ? "opacity-50" : ""}`} />
                    <span className="absolute top-2 left-2 flex gap-1">
                      {isCover ? <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-navy-900">Cover</span> : null}
                      {!photo.is_published ? <span className="rounded-full bg-ink/80 px-2 py-0.5 text-xs font-semibold text-white">Hidden</span> : null}
                    </span>
                  </Link>
                  <div className="grid gap-1 p-3">
                    <p className={`truncate text-sm ${photo.caption ? "font-semibold text-ink" : "text-ink-muted italic"}`}>{photo.caption || "No caption"}</p>
                    <div className="flex flex-wrap gap-x-3 text-sm">
                      {!isCover ? (
                        <button
                          type="button"
                          disabled={busyPhoto !== null}
                          onClick={() => run(() => adminApi.updateAlbum(id, detailsForm(album, photo.id)), "Cover updated.", photo.id)}
                          className="min-h-11 font-semibold text-sky-600 hover:text-navy-900 disabled:opacity-60"
                        >
                          Make cover
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={busyPhoto !== null}
                        onClick={() => run(() => adminApi.removeAlbumPhoto(id, photo.id), "Photo taken out of the album. It is still in the gallery.", photo.id)}
                        className="min-h-11 font-semibold text-ink-muted hover:text-red-700 disabled:opacity-60"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-navy-900/10 pt-6">
        {confirmDelete ? (
          <>
            <span className="text-sm text-ink">Delete this album? Its photos stay in the gallery.</span>
            <DangerButton type="button" onClick={onDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete album"}
            </DangerButton>
            <SecondaryButton type="button" onClick={() => setConfirmDelete(false)}>
              Cancel
            </SecondaryButton>
          </>
        ) : (
          <SecondaryButton type="button" onClick={() => setConfirmDelete(true)}>
            Delete album
          </SecondaryButton>
        )}
      </div>

      {picking ? (
        <PhotoMultiPicker
          albumId={album.id}
          onClose={() => setPicking(false)}
          onAdd={async (photoIds) => {
            const updated = await adminApi.addAlbumPhotos(id, photoIds);
            done(updated, `${photoIds.length} ${photoIds.length === 1 ? "photo" : "photos"} added.`);
          }}
        />
      ) : null}
    </div>
  );
}
