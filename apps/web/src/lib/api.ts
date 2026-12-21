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
  album: { id: number; title: string; slug: string } | null;
  is_featured: boolean;
  is_published: boolean;
  sort_order: number;
  created_at: string;
};

export type GalleryAlbum = {
  id: number;
  title: string;
  slug: string;
  description: string;
  event_date: string | null;
  cover_photo_id: number | null;
  /** The chosen cover, or the album's first photo. */
  cover: GalleryPhoto | null;
  photo_count: number;
  is_published: boolean;
  sort_order: number;
};

export type GalleryAlbumDetail = GalleryAlbum & { photos: GalleryPhoto[] };

/** "2026-03-14" → "14 March 2026". Dates are shown as entered, without time zones. */
export function formatDate(value: string | null, dateLocale = "en-GB"): string | null {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(dateLocale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Text that describes a photo for screen readers. */
/** A photo's alt text, or a description made from its category. `photoFrom` holds a {name} placeholder. */
export function photoAlt(photo: GalleryPhoto, photoFrom = "Photo from {name}"): string {
  return photo.alt_text || photo.caption || photoFrom.replace("{name}", photo.category?.name ?? "Hawk Orbit");
}

export type SiteImage = { url: string; width: number; height: number; alt_text: string };

/** Images for the website's fixed spots, by spot key. Missing keys show a placeholder. */
export type SiteImages = Partial<Record<SiteImageKey, SiteImage>>;

export type SiteImageKey =
  | "home_hero_main"
  | "home_hero_top"
  | "home_hero_bottom"
  | "home_batch_main"
  | "home_batch_top"
  | "home_batch_bottom";

export type SiteImageSlot = {
  key: SiteImageKey;
  page: string;
  section: string;
  label: string;
  aspect: string;
  image: SiteImage | null;
  updated_at: string | null;
};

export type Application = {
  id: number;
  kind: "student" | "volunteer" | "mentor" | "partner" | "contact";
  kind_label: string;
  name: string;
  email: string;
  phone: string | null;
  answers: Record<string, string>;
  message: string;
  is_read: boolean;
  /** Whether it was emailed to the team. False when email isn't set up or sending failed. */
  emailed: boolean;
  created_at: string;
};

export type VisitInsights = {
  days: number;
  total_views: number;
  total_visitors: number;
  views_today: number;
  visitors_today: number;
  all_time_views: number;
  daily: { day: string; views: number; visitors: number }[];
  top_pages: { path: string; views: number }[];
};
