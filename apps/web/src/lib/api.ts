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
