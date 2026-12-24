import "server-only";

import { API_REVALIDATE_SECONDS, serverApiUrl, type GalleryAlbum, type GalleryAlbumDetail, type GalleryCategory, type GalleryPhoto } from "./api";

async function getJson<T>(path: string, fallback: T): Promise<T> {
  try {
    const response = await fetch(`${serverApiUrl()}${path}`, { next: { revalidate: API_REVALIDATE_SECONDS } });
    if (!response.ok) return fallback;
    return (await response.json()) as T;
  } catch {
    return fallback;
  }
}

/** Categories that have published photos. Empty if the API is unreachable. */
export async function getGalleryCategories(): Promise<GalleryCategory[]> {
  return getJson<GalleryCategory[]>("/gallery/categories", []);
}

/** Published photos, newest first. Empty if the API is unreachable. */
export async function getGalleryPhotos(options: { featured?: boolean; limit?: number } = {}): Promise<GalleryPhoto[]> {
  const params = new URLSearchParams({ limit: String(options.limit ?? 500) });
  if (options.featured) params.set("featured", "true");
  return getJson<GalleryPhoto[]>(`/gallery/photos?${params}`, []);
}

/** Published albums with photos, newest event first. Empty if the API is unreachable. */
export async function getGalleryAlbums(): Promise<GalleryAlbum[]> {
  return getJson<GalleryAlbum[]>("/gallery/albums", []);
}

/** One published album with its photos, or null if it doesn't exist or is hidden. */
export async function getGalleryAlbum(slug: string): Promise<GalleryAlbumDetail | null> {
  return getJson<GalleryAlbumDetail | null>(`/gallery/albums/${encodeURIComponent(slug)}`, null);
}
