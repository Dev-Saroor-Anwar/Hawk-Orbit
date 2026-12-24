import "server-only";

import { cacheLife } from "next/cache";

import { serverApiUrl, type GalleryAlbum, type GalleryAlbumDetail, type GalleryCategory, type GalleryPhoto } from "./api";

async function getJson<T>(path: string, fallback: T): Promise<T> {
  try {
    const response = await fetch(`${serverApiUrl()}${path}`);
    if (!response.ok) return fallback;
    return (await response.json()) as T;
  } catch {
    return fallback;
  }
}

/** Categories that have published photos. Empty if the API is unreachable. */
export async function getGalleryCategories(): Promise<GalleryCategory[]> {
  "use cache";
  cacheLife("minutes");
  return getJson<GalleryCategory[]>("/gallery/categories", []);
}

/** Published photos, newest first. Empty if the API is unreachable. */
export async function getGalleryPhotos(options: { featured?: boolean; limit?: number } = {}): Promise<GalleryPhoto[]> {
  "use cache";
  cacheLife("minutes");
  const params = new URLSearchParams({ limit: String(options.limit ?? 500) });
  if (options.featured) params.set("featured", "true");
  return getJson<GalleryPhoto[]>(`/gallery/photos?${params}`, []);
}

/** Published albums with photos, newest event first. Empty if the API is unreachable. */
export async function getGalleryAlbums(): Promise<GalleryAlbum[]> {
  "use cache";
  cacheLife("minutes");
  return getJson<GalleryAlbum[]>("/gallery/albums", []);
}

/** One published album with its photos, or null if it doesn't exist or is hidden. */
export async function getGalleryAlbum(slug: string): Promise<GalleryAlbumDetail | null> {
  "use cache";
  cacheLife("minutes");
  return getJson<GalleryAlbumDetail | null>(`/gallery/albums/${encodeURIComponent(slug)}`, null);
}
