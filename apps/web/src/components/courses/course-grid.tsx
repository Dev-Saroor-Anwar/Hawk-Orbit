import type { Locale } from "@/i18n/config";
import { localizePath } from "@/i18n/config";
import type { Course } from "@/lib/api";

import { CourseCard } from "./course-card";
import type { CourseText } from "./types";

/** Course cards in as many columns as fill the row. A single course gets one wide card. */
export function CourseGrid({ courses, locale, t }: { courses: Course[]; locale: Locale; t: CourseText }) {
  const single = courses.length === 1;
  const columns = single ? "" : courses.length === 2 || courses.length === 4 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3";
  return (
    <ul className={`grid gap-6 ${columns}`}>
      {courses.map((course) => (
        <li key={course.id}>
          <CourseCard course={course} href={localizePath(locale, `/courses/${course.slug}`)} t={t} wide={single} />
        </li>
      ))}
    </ul>
  );
}
