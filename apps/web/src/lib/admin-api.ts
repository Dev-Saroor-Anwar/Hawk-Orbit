"use client";

import {
  API_URL,
  type Activity,
  type Admin,
  type AdminAccount,
  type AdminCourseDetail,
  type AdminPasswordLink,
  type AdminRole,
  type AdminStudent,
  type AdminStudentDetail,
  type Application,
  type Course,
  type CourseCategory,
  type CourseStudent,
  type GalleryAlbum,
  type GalleryAlbumDetail,
  type GalleryCategory,
  type GalleryPhoto,
  type Job,
  type Overview,
  type Payment,
  type PaymentSettings,
  type PaymentSummary,
  type SiteImageSlot,
  type StudentStatus,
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

/** What to show for something that went wrong. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  return error instanceof Error ? error.message : fallback;
}

/** True when the server is down or busy, rather than saying no. */
export function isOutage(error: unknown): boolean {
  return !(error instanceof ApiError) || error.status === 0 || error.status === 429 || error.status >= 500;
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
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
  return response;
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await send(path, init);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** One page of a long list, and how many entries there are on all pages. */
export type Page<T> = { items: T[]; total: number; unread: number };

/** How many entries the long admin lists show at a time. */
export const PAGE_SIZE = 50;

async function requestPage<T>(path: string, page: number): Promise<Page<T>> {
  const query = `limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`;
  const response = await send(`${path}${path.includes("?") ? "&" : "?"}${query}`);
  return {
    items: (await response.json()) as T[],
    total: Number(response.headers.get("X-Total-Count") ?? 0),
    unread: Number(response.headers.get("X-Unread-Count") ?? 0),
  };
}

/**
 * Like request(), but reports upload progress (0 to 1), for large files such as lecture
 * videos. fetch() can't report upload progress, so this uses XMLHttpRequest.
 */
export function requestWithProgress<T>(path: string, method: string, body: FormData, onProgress?: (fraction: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `${API_URL}${path}`);
    xhr.withCredentials = true;
    xhr.responseType = "json";
    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(event.loaded / event.total);
      };
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.response as T);
        return;
      }
      const detail = xhr.response?.detail;
      let message = "Something went wrong. Please try again.";
      if (xhr.status === 413) message = "That file is too large for the server to accept.";
      else if (typeof detail === "string") message = detail;
      else if (Array.isArray(detail) && detail[0]?.msg) message = detail[0].msg;
      reject(new ApiError(xhr.status, message));
    };
    xhr.onerror = () => reject(new ApiError(0, "The upload stopped. Check your connection and that the API is running, then try again."));
    xhr.send(body);
  });
}

export type PaymentFilters = { status?: string; courseId?: number; q?: string };

function paymentQuery({ status, courseId, q }: PaymentFilters): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (courseId) params.set("course_id", String(courseId));
  if (q?.trim()) params.set("q", q.trim());
  const text = params.toString();
  return text ? `?${text}` : "";
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/** A path with only the filters that are set. */
function withQuery(path: string, filters: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) if (value) params.set(name, String(value));
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

export const adminApi = {
  /** The admin, or a token to send back with a code when two-step sign-in is on. */
  login: (email: string, password: string) =>
    request<Admin | { two_step_token: string }>("/auth/login", json("POST", { email, password })),
  loginWithCode: (token: string, code: string) => request<Admin>("/auth/login/code", json("POST", { token, code })),
  /** Choose a password with a link from an owner. */
  setPassword: (token: string, password: string) =>
    request<void>("/auth/set-password", json("POST", { token, password })),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  me: () => request<Admin>("/auth/me"),
  rename: (name: string) => request<Admin>("/auth/me", json("PATCH", { name })),
  changePassword: (current: string, password: string) =>
    request<void>("/auth/password", json("POST", { current_password: current, new_password: password })),
  startTwoStep: (password: string) =>
    request<{ secret: string; uri: string }>("/auth/two-step/start", json("POST", { password })),
  confirmTwoStep: (code: string) => request<{ codes: string[] }>("/auth/two-step/confirm", json("POST", { code })),
  turnOffTwoStep: (password: string) => request<void>("/auth/two-step/off", json("POST", { password })),

  overview: () => request<Overview>("/admin/overview"),

  listAdmins: () => request<AdminAccount[]>("/admin/admins"),
  createAdmin: (details: { name: string; email: string; role: AdminRole }) =>
    request<AdminPasswordLink>("/admin/admins", json("POST", details)),
  updateAdmin: (id: number, changes: Partial<{ name: string; email: string; role: AdminRole; is_active: boolean }>) =>
    request<AdminAccount>(`/admin/admins/${id}`, json("PATCH", changes)),
  /** Their old password stops working at once. */
  newPasswordLink: (id: number) => request<AdminPasswordLink>(`/admin/admins/${id}/password-link`, { method: "POST" }),
  resetTwoStep: (id: number) => request<AdminAccount>(`/admin/admins/${id}/two-step`, { method: "DELETE" }),
  deleteAdmin: (id: number) => request<void>(`/admin/admins/${id}`, { method: "DELETE" }),
  listActivity: (filters: { adminId?: number; area?: string }, page: number) =>
    requestPage<Activity>(withQuery("/admin/activity", { admin_id: filters.adminId, area: filters.area }), page),

  listStudents: (filters: { q?: string; status?: StudentStatus }, page: number) =>
    requestPage<AdminStudent>(withQuery("/admin/students", { q: filters.q, status: filters.status }), page),
  getStudent: (id: number) => request<AdminStudentDetail>(`/admin/students/${id}`),
  correctStudent: (id: number, details: { name: string; email: string; correct_certificates: boolean }) =>
    request<AdminStudentDetail>(`/admin/students/${id}`, json("PATCH", details)),
  setStudentBlocked: (id: number, blocked: boolean) =>
    request<AdminStudentDetail>(`/admin/students/${id}/${blocked ? "block" : "unblock"}`, { method: "POST" }),
  deleteStudent: (id: number) => request<void>(`/admin/students/${id}`, { method: "DELETE" }),

  visitInsights: (days: number) => request<VisitInsights>(`/admin/visits?days=${days}`),

  listApplications: (filters: { kind?: string; q?: string }, page: number) =>
    requestPage<Application>(withQuery("/admin/applications", filters), page),
  updateApplication: (id: number, changes: { is_read?: boolean; is_kept?: boolean }) =>
    request<Application>(`/admin/applications/${id}`, json("PATCH", changes)),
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
  /** Uploads a photo to be processed in the background. Sending the same key again never adds it twice. */
  queuePhoto: (data: FormData, key: string) =>
    request<Job>("/admin/gallery/photos/jobs", { method: "POST", body: data, headers: { "Idempotency-Key": key } }),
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

  listCourseCategories: () => request<CourseCategory[]>("/admin/courses/categories"),
  createCourseCategory: (data: FormData) =>
    request<CourseCategory>("/admin/courses/categories", { method: "POST", body: data }),
  updateCourseCategory: (id: number, data: FormData) =>
    request<CourseCategory>(`/admin/courses/categories/${id}`, { method: "PUT", body: data }),
  deleteCourseCategory: (id: number) => request<void>(`/admin/courses/categories/${id}`, { method: "DELETE" }),

  listCourses: () => request<Course[]>("/admin/courses"),
  getCourse: (id: number) => request<AdminCourseDetail>(`/admin/courses/${id}`),
  createCourse: (data: FormData) => request<AdminCourseDetail>("/admin/courses", { method: "POST", body: data }),
  updateCourse: (id: number, data: FormData) =>
    request<AdminCourseDetail>(`/admin/courses/${id}`, { method: "PUT", body: data }),
  deleteCourse: (id: number) => request<void>(`/admin/courses/${id}`, { method: "DELETE" }),
  courseStudents: (id: number, page: number) => requestPage<CourseStudent>(`/admin/courses/${id}/students`, page),
  addLesson: (courseId: number, data: FormData, onProgress?: (fraction: number) => void) =>
    requestWithProgress<AdminCourseDetail>(`/admin/courses/${courseId}/lessons`, "POST", data, onProgress),
  updateLesson: (id: number, data: FormData, onProgress?: (fraction: number) => void) =>
    requestWithProgress<AdminCourseDetail>(`/admin/courses/lessons/${id}`, "PUT", data, onProgress),
  deleteLesson: (id: number) => request<AdminCourseDetail>(`/admin/courses/lessons/${id}`, { method: "DELETE" }),
  reorderLessons: (courseId: number, lessonIds: number[]) =>
    request<AdminCourseDetail>(`/admin/courses/${courseId}/lessons/order`, json("PUT", { lesson_ids: lessonIds })),
  grantCourseAccess: (id: number, email: string) =>
    request<CourseStudent[]>(`/admin/courses/${id}/students`, json("POST", { email })),
  removeCourseAccess: (id: number, studentId: number) =>
    request<CourseStudent[]>(`/admin/courses/${id}/students/${studentId}`, { method: "DELETE" }),

  listPayments: (filters: PaymentFilters, page: number) => requestPage<Payment>(`/admin/payments${paymentQuery(filters)}`, page),
  paymentsExportUrl: (filters: PaymentFilters = {}) => `${API_URL}/admin/payments/export.csv${paymentQuery(filters)}`,
  exportPayments: (filters: PaymentFilters) => request<Job>(`/admin/payments/export${paymentQuery(filters)}`, { method: "POST" }),
  paymentSettings: () => request<PaymentSettings>("/admin/payments/settings"),
  paymentSummary: () => request<PaymentSummary>("/admin/payments/summary"),
  refundPayment: (id: number, removeAccess: boolean) =>
    request<Payment>(`/admin/payments/${id}/refund`, json("POST", { remove_access: removeAccess })),

  listJobs: (failedOnly: boolean) => request<Job[]>(`/admin/jobs${failedOnly ? "?status=failed" : ""}`),
  getJobs: (ids: string[]) => request<Job[]>(`/admin/jobs?${new URLSearchParams(ids.map((id) => ["ids", id]))}`),
  retryJob: (id: string) => request<Job>(`/admin/jobs/${id}/retry`, { method: "POST" }),
  dismissJob: (id: string) => request<void>(`/admin/jobs/${id}`, { method: "DELETE" }),
  jobFileUrl: (id: string) => `${API_URL}/admin/jobs/${id}/file`,

  listSiteImages: () => request<SiteImageSlot[]>("/admin/site-images"),
  setSiteImage: (key: string, data: FormData) =>
    request<SiteImageSlot>(`/admin/site-images/${key}`, { method: "PUT", body: data }),
  clearSiteImage: (key: string) => request<void>(`/admin/site-images/${key}`, { method: "DELETE" }),
};
