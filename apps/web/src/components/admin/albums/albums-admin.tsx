"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { adminApi } from "@/lib/admin-api";
import { formatDate, mediaUrl, photoAlt, type GalleryAlbum } from "@/lib/api";

import { Field, inputClass, PrimaryButton, SecondaryButton } from "../ui";

export function AlbumsAdmin() {
  const router = useRouter();
  const [albums, setAlbums] = useState<GalleryAlbum[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .listAlbums()
      .then((result) => {
        if (!cancelled) setAlbums(result);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Could not load albums.");
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!form.get("event_date")) form.delete("event_date");
    setSaving(true);
    setError(null);
    try {
      const album = await adminApi.createAlbum(form);
      router.push(`/admin/albums/${album.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the album.");
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-navy-900">Albums</h1>
          <p className="mt-1 text-ink-muted">
            Group gallery photos into albums, such as one for each day of a programme. Albums show at the top of the Gallery page.
          </p>
        </div>
        {!creating ? (
          <PrimaryButton type="button" onClick={() => setCreating(true)}>
            New album
          </PrimaryButton>
        ) : null}
      </div>

      {creating ? (
        <form onSubmit={onCreate} aria-labelledby="new-album-heading" className="mt-6 grid gap-6 rounded-2xl bg-white p-6 ring-1 ring-navy-900/10 sm:p-8">
          <h2 id="new-album-heading" className="font-display text-xl font-extrabold text-navy-900">
            New album
          </h2>
          <div className="grid items-start gap-6 sm:grid-cols-2">
            <Field label="Title" htmlFor="title" hint="For example: Day 1, Orientation">
              <input id="title" name="title" required maxLength={120} autoFocus className={inputClass} />
            </Field>
            <Field label="Date" htmlFor="event_date" optional>
              <input id="event_date" name="event_date" type="date" className={inputClass} />
            </Field>
          </div>
          <Field label="Description" htmlFor="description" optional hint="Shown at the top of the album page.">
            <textarea id="description" name="description" rows={3} maxLength={2000} className={inputClass} />
          </Field>
          {error ? (
            <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? "Creating…" : "Create and add photos"}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setCreating(false)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      ) : null}

      {loadError ? (
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {loadError}
          <SecondaryButton
            type="button"
            onClick={() => {
              setLoadError(null);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </SecondaryButton>
        </div>
      ) : null}

      {albums === null && !loadError ? <p className="mt-8 text-ink-muted">Loading albums…</p> : null}

      {albums?.length === 0 && !creating ? (
        <div className="mt-8 rounded-2xl border border-dashed border-navy-900/20 bg-white p-10 text-center">
          <h2 className="font-display text-xl font-extrabold text-navy-900">No albums yet</h2>
          <p className="mt-2 text-ink-muted">Create one, for example &ldquo;Day 1&rdquo;, then add photos to it.</p>
          <PrimaryButton type="button" onClick={() => setCreating(true)} className="mt-6">
            New album
          </PrimaryButton>
        </div>
      ) : null}

      {albums && albums.length > 0 ? (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => (
            <li key={album.id}>
              <Link
                href={`/admin/albums/${album.id}`}
                className="group block overflow-hidden rounded-2xl bg-white ring-1 ring-navy-900/10 hover:ring-navy-900/40 focus-visible:outline-2 focus-visible:outline-sky-500"
              >
                <div className="relative aspect-[16/10] bg-sky-100">
                  {album.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl(album.cover.thumb_url) ?? ""} alt={photoAlt(album.cover)} loading="lazy" className="size-full object-cover" />
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center text-sm text-navy-900/60">No photos yet</span>
                  )}
                  {!album.is_published ? (
                    <span className="absolute top-2 left-2 rounded-full bg-ink/80 px-2 py-0.5 text-xs font-semibold text-white">Hidden</span>
                  ) : null}
                </div>
                <div className="p-4">
                  <p className="truncate font-semibold text-ink">{album.title}</p>
                  <p className="text-sm text-ink-muted">
                    {[formatDate(album.event_date), `${album.photo_count} ${album.photo_count === 1 ? "photo" : "photos"}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
