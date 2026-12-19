"use client";

import { useEffect, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import type { GalleryAlbum } from "@/lib/api";

import { inputClass } from "../ui";

/** A select of all albums, named album_id. Empty means no album. */
export function AlbumSelect({
  id,
  defaultValue,
  onChange,
}: {
  id: string;
  defaultValue?: number | null;
  onChange?: (albumId: number | null) => void;
}) {
  const [albums, setAlbums] = useState<GalleryAlbum[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .listAlbums()
      .then(setAlbums)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load albums."));
  }, []);

  // Until the list loads, keep the current album so saving early doesn't clear it.
  const keep = defaultValue ? <input type="hidden" name="album_id" value={defaultValue} /> : null;
  if (error)
    return (
      <>
        {keep}
        <p className="text-sm text-red-700">{error}</p>
      </>
    );
  if (!albums)
    return (
      <>
        {keep}
        <p className="text-sm text-ink-muted">Loading…</p>
      </>
    );

  return (
    <select
      id={id}
      name="album_id"
      defaultValue={defaultValue ?? ""}
      onChange={(event) => onChange?.(event.target.value ? Number(event.target.value) : null)}
      className={inputClass}
    >
      <option value="">No album</option>
      {albums.map((album) => (
        <option key={album.id} value={album.id}>
          {album.title}
        </option>
      ))}
    </select>
  );
}
