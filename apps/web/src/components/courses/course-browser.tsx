"use client";

import { useState } from "react";

import type { Locale } from "@/i18n/config";
import { localizePath } from "@/i18n/config";
import type { Course, CourseCategory } from "@/lib/api";

import { CourseCard } from "./course-card";
import type { CourseText } from "./types";

export function CourseBrowser({
  courses,
  categories,
  locale,
  t,
}: {
  courses: Course[];
  categories: CourseCategory[];
  locale: Locale;
  t: CourseText;
}) {
  const [active, setActive] = useState("all");
  const visible = active === "all" ? courses : courses.filter((course) => course.category?.slug === active);
  const filters = [{ slug: "all", name: t.list.all, course_count: courses.length }, ...categories];

  return (
    <>
      {categories.length > 0 ? (
        <div role="group" aria-label={t.list.filterLabel} className="mb-10 flex flex-wrap gap-2">
          {filters.map((category) => (
            <button
              key={category.slug}
              type="button"
              aria-pressed={active === category.slug}
              onClick={() => setActive(category.slug)}
              className="min-h-11 rounded-full border border-navy-900/15 px-4 text-sm font-medium text-ink-muted transition hover:border-navy-900 hover:text-navy-900 active:scale-95 aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white"
            >
              {category.name} <span className="opacity-70">{category.course_count}</span>
            </button>
          ))}
        </div>
      ) : null}
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((course) => (
          <li key={course.id}>
            <CourseCard course={course} href={localizePath(locale, `/courses/${course.slug}`)} t={t} />
          </li>
        ))}
      </ul>
    </>
  );
}
