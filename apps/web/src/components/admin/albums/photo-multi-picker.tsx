"use client";

import { useEffect, useRef, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import { mediaUrl, photoAlt, type GalleryPhoto } from "@/lib/api";

import { CardsSkeleton, LoadError } from "../loading";
import { PrimaryButton, SecondaryButton } from "../ui";

/** A dialog to tick several gallery photos. Photos already in this album are left out. */
export function PhotoMultiPicker({
  albumId,
  onAdd,
  onClose,
}: {
  albumId: number;
  onAdd: (photoIds: number[]) => Promise<void>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [photos, setPhotos] = useState<GalleryPhoto[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    adminApi
      .listPhotos()
      .then((result) => setPhotos(result.filter((photo) => photo.album?.id !== albumId)))
      .catch((err) => setLoadError(err instanceof Error ? err.message : "Could not load the gallery."));
  }, [albumId, attempt]);

  useEffect(() => dialog.current?.showModal(), []);

  function toggle(id: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function add() {
    setSaving(true);
    setError(null);
    try {
      await onAdd([...selected]);
      dialog.current?.close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the photos.");
      setSaving(false);
    }
  }

  const movingCount = photos?.filter((p) => selected.has(p.id) && p.album).length ?? 0;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="multi-picker-title"
      onClose={onClose}
      className="m-auto w-[min(60rem,calc(100%-2rem))] rounded-2xl bg-white p-0 shadow-xl backdrop:bg-navy-950/60"
    >
      <div className="flex items-center justify-between gap-4 border-b border-navy-900/10 px-6 py-4">
        <h2 id="multi-picker-title" className="font-display text-xl font-extrabold text-navy-900">
          Add photos from the gallery
        </h2>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Close"
          className="inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-sky-50"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div className="max-h-[60vh] overflow-y-auto p-6">
        {loadError ? (
          <LoadError
            message={loadError}
            onRetry={() => {
              setLoadError(null);
              setAttempt((number) => number + 1);
            }}
          />
        ) : null}
        {photos === null && !loadError ? <CardsSkeleton label="Loading photos…" count={8} grid="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4" picture="aspect-[4/3]" /> : null}
        {photos?.length === 0 ? (
          <p className="text-ink-muted">Every gallery photo is already in this album. Upload new photos to add more.</p>
        ) : null}
        {photos && photos.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {photos.map((photo) => {
              const checked = selected.has(photo.id);
              return (
                <li key={photo.id}>
                  <label
                    className={`group relative block cursor-pointer overflow-hidden rounded-xl ring-1 focus-within:outline-2 focus-within:outline-sky-500 ${checked ? "ring-3 ring-sky-500" : "ring-navy-900/10 hover:ring-navy-900/40"}`}
                  >
                    <input type="checkbox" checked={checked} onChange={() => toggle(photo.id)} className="absolute top-2 left-2 size-5 accent-navy-900" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mediaUrl(photo.thumb_url) ?? ""} alt={photoAlt(photo)} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                    <span className="block truncate px-2 pt-1.5 text-xs text-ink">{photo.caption || "No caption"}</span>
                    <span className="block truncate px-2 pb-1.5 text-xs text-ink-muted">
                      {photo.album ? `In ${photo.album.title}` : "Not in an album"}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy-900/10 px-6 py-4">
        <p className="text-sm text-ink-muted" aria-live="polite">
          {selected.size} selected
          {movingCount > 0 ? `. ${movingCount} will move out of ${movingCount === 1 ? "its" : "their"} current album.` : ""}
        </p>
        <div className="flex gap-2">
          <SecondaryButton type="button" onClick={() => dialog.current?.close()}>
            Cancel
          </SecondaryButton>
          <PrimaryButton type="button" onClick={add} disabled={selected.size === 0 || saving}>
            {saving ? "Adding…" : `Add ${selected.size || ""} ${selected.size === 1 ? "photo" : "photos"}`.replace("  ", " ")}
          </PrimaryButton>
        </div>
      </div>
      {error ? (
        <p role="alert" className="mx-6 mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
    </dialog>
  );
}
