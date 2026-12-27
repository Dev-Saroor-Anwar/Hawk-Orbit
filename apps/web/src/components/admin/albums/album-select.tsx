"use client";

import { useEffect, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import type { GalleryAlbum } from "@/lib/api";
import { Bone, Skeleton } from "@/components/skeleton";

import { LoadError } from "../loading";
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
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    adminApi
      .listAlbums()
      .then(setAlbums)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load albums."));
  }, [attempt]);

  // Until the list loads, keep the current album so saving early doesn't clear it.
  const keep = defaultValue ? <input type="hidden" name="album_id" value={defaultValue} /> : null;
  if (error)
    return (
      <>
        {keep}
        <LoadError
          message={error}
          onRetry={() => {
            setError(null);
            setAttempt((number) => number + 1);
          }}
        />
      </>
    );
  if (!albums)
    return (
      <>
        {keep}
        <Skeleton label="Loading albums…">
          <Bone className="h-[46px] w-full" />
        </Skeleton>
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
