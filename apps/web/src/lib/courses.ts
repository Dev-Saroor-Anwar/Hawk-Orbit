import "server-only";

import type { Certificate, Course, CourseCategory, CourseDetail } from "./api";
import { getItem, getList } from "./public-api";

/** Categories that have published courses. */
export async function getCourseCategories(): Promise<CourseCategory[]> {
  return (await getList<CourseCategory[]>("/courses/categories")) ?? [];
}

/** Published courses in the admin's order, or null when the list couldn't be read. */
export async function getCourses(): Promise<Course[] | null> {
  return getList<Course[]>("/courses");
}

/** One published course with its lesson list, or null if it doesn't exist or is hidden. */
export async function getCourse(slug: string): Promise<CourseDetail | null> {
  return getItem<CourseDetail>(`/courses/${encodeURIComponent(slug)}`);
}

/** A certificate by its code, or null if no certificate has that code. */
export async function getCertificate(code: string): Promise<Certificate | null> {
  return getItem<Certificate>(`/certificates/${encodeURIComponent(code)}`);
}
