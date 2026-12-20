"use client";

import {
  API_URL,
  type Application,
  type GalleryAlbum,
  type GalleryAlbumDetail,
  type GalleryCategory,
  type GalleryPhoto,
  type SiteImageSlot,
  type TeamMember,
  type VisitInsights,
} from "./api";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, credentials: "include" });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check that the API is running and try again.");
  }
  if (!response.ok) {
    let message = "Something went wrong. Please try again.";
    try {
      const body = await response.json();
      if (typeof body.detail === "string") message = body.detail;
      else if (Array.isArray(body.detail) && body.detail[0]?.msg) message = body.detail[0].msg;
    } catch {
      // Keep the generic message.
    }
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export type Admin = { id: number; email: string; name: string };

export const adminApi = {
  login: (email: string, password: string) =>
    request<Admin>("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  me: () => request<Admin>("/auth/me"),

  visitInsights: (days: number) => request<VisitInsights>(`/admin/visits?days=${days}`),

  listApplications: (kind?: string) =>
    request<Application[]>(`/admin/applications${kind ? `?kind=${kind}` : ""}`),
  setApplicationRead: (id: number, isRead: boolean) =>
    request<Application>(`/admin/applications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_read: isRead }),
    }),
  deleteApplication: (id: number) => request<void>(`/admin/applications/${id}`, { method: "DELETE" }),

  listTeam: () => request<TeamMember[]>("/admin/team"),
  getTeamMember: (id: number) => request<TeamMember>(`/admin/team/${id}`),
  createTeamMember: (data: FormData) => request<TeamMember>("/admin/team", { method: "POST", body: data }),
  updateTeamMember: (id: number, data: FormData) =>
    request<TeamMember>(`/admin/team/${id}`, { method: "PUT", body: data }),
  deleteTeamMember: (id: number) => request<void>(`/admin/team/${id}`, { method: "DELETE" }),

  listCategories: () => request<GalleryCategory[]>("/admin/gallery/categories"),
  createCategory: (data: FormData) =>
    request<GalleryCategory>("/admin/gallery/categories", { method: "POST", body: data }),
  updateCategory: (id: number, data: FormData) =>
    request<GalleryCategory>(`/admin/gallery/categories/${id}`, { method: "PUT", body: data }),
  deleteCategory: (id: number) => request<void>(`/admin/gallery/categories/${id}`, { method: "DELETE" }),

  listPhotos: (categoryId?: number) =>
    request<GalleryPhoto[]>(`/admin/gallery/photos${categoryId ? `?category_id=${categoryId}` : ""}`),
  getPhoto: (id: number) => request<GalleryPhoto>(`/admin/gallery/photos/${id}`),
  uploadPhoto: (data: FormData) => request<GalleryPhoto>("/admin/gallery/photos", { method: "POST", body: data }),
  updatePhoto: (id: number, data: FormData) =>
    request<GalleryPhoto>(`/admin/gallery/photos/${id}`, { method: "PUT", body: data }),
  editPhotoImage: (id: number, data: FormData) =>
    request<GalleryPhoto>(`/admin/gallery/photos/${id}/image`, { method: "PUT", body: data }),
  deletePhoto: (id: number) => request<void>(`/admin/gallery/photos/${id}`, { method: "DELETE" }),

  listAlbums: () => request<GalleryAlbum[]>("/admin/gallery/albums"),
  getAlbum: (id: number) => request<GalleryAlbumDetail>(`/admin/gallery/albums/${id}`),
  createAlbum: (data: FormData) =>
    request<GalleryAlbumDetail>("/admin/gallery/albums", { method: "POST", body: data }),
  updateAlbum: (id: number, data: FormData) =>
    request<GalleryAlbumDetail>(`/admin/gallery/albums/${id}`, { method: "PUT", body: data }),
  deleteAlbum: (id: number) => request<void>(`/admin/gallery/albums/${id}`, { method: "DELETE" }),
  addAlbumPhotos: (id: number, photoIds: number[]) => {
    const data = new FormData();
    for (const photoId of photoIds) data.append("photo_ids", String(photoId));
    return request<GalleryAlbumDetail>(`/admin/gallery/albums/${id}/photos`, { method: "POST", body: data });
  },
  removeAlbumPhoto: (id: number, photoId: number) =>
    request<GalleryAlbumDetail>(`/admin/gallery/albums/${id}/photos/${photoId}`, { method: "DELETE" }),

  listSiteImages: () => request<SiteImageSlot[]>("/admin/site-images"),
  setSiteImage: (key: string, data: FormData) =>
    request<SiteImageSlot>(`/admin/site-images/${key}`, { method: "PUT", body: data }),
  clearSiteImage: (key: string) => request<void>(`/admin/site-images/${key}`, { method: "DELETE" }),
};
