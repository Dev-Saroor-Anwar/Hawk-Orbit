import "server-only";

import { API_REVALIDATE_SECONDS, serverApiUrl, type Certificate, type Course, type CourseCategory, type CourseDetail } from "./api";

async function getJson<T>(path: string, fallback: T): Promise<T> {
  try {
    const response = await fetch(`${serverApiUrl()}${path}`, { next: { revalidate: API_REVALIDATE_SECONDS } });
    if (!response.ok) return fallback;
    return (await response.json()) as T;
  } catch {
    return fallback;
  }
}

/** Categories that have published courses. Empty if the API is unreachable. */
export async function getCourseCategories(): Promise<CourseCategory[]> {
  return getJson<CourseCategory[]>("/courses/categories", []);
}

/** Published courses in the admin's order. Empty if the API is unreachable. */
export async function getCourses(): Promise<Course[]> {
  return getJson<Course[]>("/courses", []);
}

/** One published course with its lesson list, or null if it doesn't exist or is hidden. */
export async function getCourse(slug: string): Promise<CourseDetail | null> {
  return getJson<CourseDetail | null>(`/courses/${encodeURIComponent(slug)}`, null);
}

/** A certificate by its code, or null if no certificate has that code. */
export async function getCertificate(code: string): Promise<Certificate | null> {
  return getJson<Certificate | null>(`/certificates/${encodeURIComponent(code)}`, null);
}
