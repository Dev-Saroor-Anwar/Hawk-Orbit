export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export type TeamMember = {
  id: number;
  name: string;
  position: string | null;
  description: string;
  photo_url: string | null;
  sort_order: number;
  is_published: boolean;
  updated_at: string;
};

/** Turns a media path from the API ("/media/…") into a full URL. */
export function mediaUrl(path: string | null): string | null {
  if (!path) return null;
  return path.startsWith("http") ? path : `${API_URL}${path}`;
}

export type GalleryCategory = {
  id: number;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  photo_count: number;
};

export type GalleryPhoto = {
  id: number;
  image_url: string;
  thumb_url: string;
  width: number;
  height: number;
  thumb_width: number;
  thumb_height: number;
  caption: string;
  description: string;
  alt_text: string;
  programme: string | null;
  taken_on: string | null;
  category: { id: number; name: string; slug: string } | null;
  is_featured: boolean;
  is_published: boolean;
  sort_order: number;
  created_at: string;
};

/** "2026-03-14" → "14 March 2026". Dates are shown as entered, without time zones. */
export function formatDate(value: string | null): string | null {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Text that describes a photo for screen readers. */
export function photoAlt(photo: GalleryPhoto): string {
  return photo.alt_text || photo.caption || `Photo from ${photo.category?.name ?? "Hawk Orbit"}`;
}
