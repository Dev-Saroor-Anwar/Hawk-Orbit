"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import { formatDate, mediaUrl, photoAlt, type GalleryPhoto } from "@/lib/api";

import { SecondaryButton } from "../ui";
import { useCategories } from "./use-categories";

const linkButton =
  "inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500";

export function GalleryAdmin() {
  const { categories } = useCategories();
  const [filter, setFilter] = useState<number | "all" | "none">("all");
  const [photos, setPhotos] = useState<GalleryPhoto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .listPhotos()
      .then((result) => {
        if (!cancelled) setPhotos(result);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load photos.");
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const visible =
    photos?.filter((photo) =>
      filter === "all" ? true : filter === "none" ? photo.category === null : photo.category?.id === filter,
    ) ?? [];
  const uncategorised = photos?.filter((photo) => photo.category === null).length ?? 0;
  const countFor = (id: number) => photos?.filter((photo) => photo.category?.id === id).length ?? 0;

  const filters: { key: number | "all" | "none"; label: string; count: number }[] = [
    { key: "all", label: "All", count: photos?.length ?? 0 },
    ...(categories ?? []).map((c) => ({ key: c.id, label: c.name, count: countFor(c.id) })),
    ...(uncategorised > 0 ? [{ key: "none" as const, label: "No category", count: uncategorised }] : []),
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-navy-900">Gallery</h1>
          <p className="mt-1 text-ink-muted">Photos here appear on the Gallery page. Featured photos also show on the homepage.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/albums" className={`${linkButton} border border-navy-900/20 bg-white text-navy-900 hover:border-navy-900`}>
            Albums
          </Link>
          <Link href="/admin/gallery/categories" className={`${linkButton} border border-navy-900/20 bg-white text-navy-900 hover:border-navy-900`}>
            Categories
          </Link>
          <Link href="/admin/gallery/upload" className={`${linkButton} bg-navy-900 text-white hover:bg-navy-800`}>
            Upload photos
          </Link>
        </div>
      </div>

      {error ? (
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
          <SecondaryButton
            type="button"
            onClick={() => {
              setError(null);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </SecondaryButton>
        </div>
      ) : null}

      {photos === null && !error ? <p className="mt-8 text-ink-muted">Loading photos…</p> : null}

      {photos && photos.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-navy-900/20 bg-white p-10 text-center">
          <h2 className="font-display text-xl font-extrabold text-navy-900">No photos yet</h2>
          <p className="mt-2 text-ink-muted">Upload your first batch, for example the Founding Batch 2026 photos.</p>
          <Link href="/admin/gallery/upload" className={`${linkButton} mt-6 bg-navy-900 text-white hover:bg-navy-800`}>
            Upload photos
          </Link>
        </div>
      ) : null}

      {photos && photos.length > 0 ? (
        <>
          <div role="group" aria-label="Filter by category" className="mt-6 flex flex-wrap gap-2">
            {filters.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={filter === item.key}
                onClick={() => setFilter(item.key)}
                className="min-h-11 rounded-full border border-navy-900/15 bg-white px-4 text-sm font-medium text-ink-muted hover:border-navy-900 aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white"
              >
                {item.label} <span className="opacity-70">{item.count}</span>
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <p className="mt-8 text-ink-muted">No photos in this category yet.</p>
          ) : (
            <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {visible.map((photo) => (
                <li key={photo.id}>
                  <Link
                    href={`/admin/gallery/${photo.id}`}
                    className="group block overflow-hidden rounded-2xl bg-white ring-1 ring-navy-900/10 hover:ring-navy-900/40 focus-visible:outline-2 focus-visible:outline-sky-500"
                  >
                    <div className="relative aspect-[4/3] bg-sky-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={mediaUrl(photo.thumb_url) ?? ""} alt={photoAlt(photo)} loading="lazy" className="size-full object-cover" />
                      <div className="absolute top-2 left-2 flex gap-1">
                        {photo.is_featured ? (
                          <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-navy-900">Featured</span>
                        ) : null}
                        {!photo.is_published ? (
                          <span className="rounded-full bg-ink/80 px-2 py-0.5 text-xs font-semibold text-white">Hidden</span>
                        ) : null}
                      </div>
                    </div>
                    <div className="p-3">
                      <p className={`truncate text-sm font-semibold ${photo.caption ? "text-ink" : "text-ink-muted italic"}`}>
                        {photo.caption || "Add a caption"}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        {[photo.album?.title, photo.category?.name, formatDate(photo.taken_on)].filter(Boolean).join(" · ") || "No category"}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </div>
  );
}
