"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import { formatMinutes, formatPrice, mediaUrl, type Course, type CourseCategory } from "@/lib/api";

import { CardsSkeleton, LoadError } from "../loading";
import { ListSearch, matches, PrimaryButton } from "../ui";
import { CourseForm } from "./course-form";

export function CoursesAdmin() {
  const router = useRouter();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [search, setSearch] = useState("");
  const visible = courses?.filter((course) => matches(search, course.title, course.instructor, course.category?.name)) ?? [];
  const [categories, setCategories] = useState<CourseCategory[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([adminApi.listCourses(), adminApi.listCourseCategories()])
      .then(([courseList, categoryList]) => {
        if (cancelled) return;
        setCourses(courseList);
        setCategories(categoryList);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Could not load courses.");
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-navy-900">Courses</h1>
          <p className="mt-1 max-w-2xl text-ink-muted">
            Create courses, add their video lectures and see who has joined. Students get a certificate when they finish every lecture.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/courses/categories"
            className="inline-flex min-h-11 items-center rounded-full border border-navy-900/20 bg-white px-5 text-sm font-semibold text-navy-900 hover:border-navy-900"
          >
            Course categories
          </Link>
          {!creating ? (
            <PrimaryButton type="button" onClick={() => setCreating(true)}>
              New course
            </PrimaryButton>
          ) : null}
        </div>
      </div>

      {creating ? (
        <section aria-labelledby="new-course-heading" className="mt-6 grid gap-4">
          <h2 id="new-course-heading" className="font-display text-xl font-extrabold text-navy-900">
            New course
          </h2>
          <CourseForm
            categories={categories}
            submitLabel="Create and add lectures"
            onCancel={() => setCreating(false)}
            onSave={async (form) => {
              const course = await adminApi.createCourse(form);
              router.push(`/admin/courses/${course.id}`);
            }}
          />
        </section>
      ) : null}

      {loadError ? (
        <LoadError
          className="mt-6"
          message={loadError}
          onRetry={() => {
            setLoadError(null);
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}

      {courses?.length === 0 ? null : <ListSearch label="Search by title, teacher or category" value={search} onChange={setSearch} className="mt-6" />}

      {courses === null && !loadError ? <CardsSkeleton label="Loading courses…" grid="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" picture="aspect-[16/9]" className="mt-6" /> : null}

      {courses?.length === 0 && !creating ? (
        <div className="mt-8 rounded-2xl border border-dashed border-navy-900/20 bg-white p-10 text-center">
          <h2 className="font-display text-xl font-extrabold text-navy-900">No courses yet</h2>
          <p className="mt-2 text-ink-muted">Create your first course, then add its video lectures.</p>
          <PrimaryButton type="button" onClick={() => setCreating(true)} className="mt-6">
            New course
          </PrimaryButton>
        </div>
      ) : null}

      {courses && courses.length > 0 && visible.length === 0 ? <p className="mt-6 text-ink-muted">No courses match your search.</p> : null}

      {visible.length > 0 ? (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((course) => (
            <li key={course.id}>
              <Link
                href={`/admin/courses/${course.id}`}
                className="group block h-full overflow-hidden rounded-2xl bg-white ring-1 ring-navy-900/10 hover:ring-navy-900/40 focus-visible:outline-2 focus-visible:outline-sky-500"
              >
                <div className="relative aspect-[16/9] bg-sky-100">
                  {course.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={mediaUrl(course.cover_url) ?? ""} alt="" loading="lazy" className="size-full object-cover" />
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center text-sm text-navy-900/60">No cover</span>
                  )}
                  <span
                    className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-xs font-semibold ${course.is_published ? "bg-emerald-600 text-white" : "bg-ink/80 text-white"}`}
                  >
                    {course.is_published ? "Live" : "Hidden"}
                  </span>
                </div>
                <div className="p-4">
                  <p className="font-semibold text-ink">{course.title}</p>
                  <p className="mt-1 text-sm text-ink-muted">
                    {[
                      course.category?.name,
                      `${course.lesson_count} ${course.lesson_count === 1 ? "lecture" : "lectures"}`,
                      formatMinutes(course.total_minutes),
                      course.price_inr ? formatPrice(course.price_inr) : "Free",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
