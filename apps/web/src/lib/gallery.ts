import "server-only";

import type { GalleryAlbum, GalleryAlbumDetail, GalleryCategory, GalleryPhoto } from "./api";
import { getItem, getList } from "./public-api";

/** Categories that have published photos. */
export async function getGalleryCategories(): Promise<GalleryCategory[]> {
  return (await getList<GalleryCategory[]>("/gallery/categories")) ?? [];
}

/** Published photos, newest first, or null when the list couldn't be read. */
export async function readGalleryPhotos(options: { featured?: boolean; limit?: number } = {}): Promise<GalleryPhoto[] | null> {
  const params = new URLSearchParams({ limit: String(options.limit ?? 500) });
  if (options.featured) params.set("featured", "true");
  return getList<GalleryPhoto[]>(`/gallery/photos?${params}`);
}

/** Published photos to decorate a page with, newest first. */
export async function getGalleryPhotos(options: { featured?: boolean; limit?: number } = {}): Promise<GalleryPhoto[]> {
  return (await readGalleryPhotos(options)) ?? [];
}

/** Published albums with photos, newest event first. */
export async function getGalleryAlbums(): Promise<GalleryAlbum[]> {
  return (await getList<GalleryAlbum[]>("/gallery/albums")) ?? [];
}

/** One published album with its photos, or null if it doesn't exist or is hidden. */
export async function getGalleryAlbum(slug: string): Promise<GalleryAlbumDetail | null> {
  return getItem<GalleryAlbumDetail>(`/gallery/albums/${encodeURIComponent(slug)}`);
}
