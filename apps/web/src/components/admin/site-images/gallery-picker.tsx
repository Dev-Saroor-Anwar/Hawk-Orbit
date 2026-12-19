"use client";

import { useEffect, useRef, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import { mediaUrl, photoAlt, type GalleryPhoto } from "@/lib/api";

/** A dialog listing gallery photos. Calls onPick with the chosen photo's id. */
export function GalleryPicker({ title, onPick, onClose }: { title: string; onPick: (id: number) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [photos, setPhotos] = useState<GalleryPhoto[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
    adminApi
      .listPhotos()
      .then(setPhotos)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the gallery."));
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="picker-title"
      onClose={onClose}
      className="m-auto w-[min(56rem,calc(100%-2rem))] rounded-2xl bg-white p-0 shadow-xl backdrop:bg-navy-950/60"
    >
      <div className="flex items-center justify-between gap-4 border-b border-navy-900/10 px-6 py-4">
        <h2 id="picker-title" className="font-display text-xl font-extrabold text-navy-900">
          {title}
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
      <div className="max-h-[70vh] overflow-y-auto p-6">
        {error ? <p role="alert" className="text-red-700">{error}</p> : null}
        {photos === null && !error ? <p className="text-ink-muted">Loading photos…</p> : null}
        {photos?.length === 0 ? <p className="text-ink-muted">The gallery is empty. Upload photos to the gallery first, or upload an image here directly.</p> : null}
        {photos && photos.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {photos.map((photo) => (
              <li key={photo.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(photo.id);
                    dialog.current?.close();
                  }}
                  className="group block w-full overflow-hidden rounded-xl text-left ring-1 ring-navy-900/10 hover:ring-2 hover:ring-sky-500 focus-visible:outline-2 focus-visible:outline-sky-500"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(photo.thumb_url) ?? ""} alt={photoAlt(photo)} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                  <span className="block truncate px-2 py-1.5 text-xs text-ink-muted">{photo.caption || photo.category?.name || "No caption"}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </dialog>
  );
}
