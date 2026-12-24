import "server-only";

import { cacheLife } from "next/cache";

import { serverApiUrl, type Certificate, type Course, type CourseCategory, type CourseDetail } from "./api";

async function getJson<T>(path: string, fallback: T): Promise<T> {
  try {
    const response = await fetch(`${serverApiUrl()}${path}`);
    if (!response.ok) return fallback;
    return (await response.json()) as T;
  } catch {
    return fallback;
  }
}

/** Categories that have published courses. Empty if the API is unreachable. */
export async function getCourseCategories(): Promise<CourseCategory[]> {
  "use cache";
  cacheLife("minutes");
  return getJson<CourseCategory[]>("/courses/categories", []);
}

/** Published courses in the admin's order. Empty if the API is unreachable. */
export async function getCourses(): Promise<Course[]> {
  "use cache";
  cacheLife("minutes");
  return getJson<Course[]>("/courses", []);
}

/** One published course with its lesson list, or null if it doesn't exist or is hidden. */
export async function getCourse(slug: string): Promise<CourseDetail | null> {
  "use cache";
  cacheLife("minutes");
  return getJson<CourseDetail | null>(`/courses/${encodeURIComponent(slug)}`, null);
}

/** A certificate by its code, or null if no certificate has that code. */
export async function getCertificate(code: string): Promise<Certificate | null> {
  "use cache";
  cacheLife("hours");
  return getJson<Certificate | null>(`/certificates/${encodeURIComponent(code)}`, null);
}
