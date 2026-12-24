import type { CourseText } from "./types";

import { formatMinutes, formatPrice, type Course } from "@/lib/api";

/** "8 lectures · 2h 15m" in the page's language. */
export function courseFacts(course: Course, t: CourseText): string {
  const lectures = `${course.lesson_count} ${course.lesson_count === 1 ? t.lecture : t.lectures}`;
  return [lectures, formatMinutes(course.total_minutes, t.units)].filter(Boolean).join(" · ");
}

export function coursePrice(course: Course, t: CourseText): string {
  return course.price_inr > 0 ? formatPrice(course.price_inr) : t.free;
}
