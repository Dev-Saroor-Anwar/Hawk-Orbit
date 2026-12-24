import Link from "next/link";

import { ButtonArrow, buttonClasses } from "@/components/button-link";
import type { Course } from "@/lib/api";
import { mediaUrl } from "@/lib/api";

import { courseFacts, coursePrice } from "./course-meta";
import type { CourseText } from "./types";

/**
 * A course in the Courses list. Works in server and client components. ``wide`` puts the
 * picture beside the words on larger screens, for a course that has the row to itself.
 */
export function CourseCard({ course, href, t, wide = false }: { course: Course; href: string; t: CourseText; wide?: boolean }) {
  return (
    <Link
      href={href}
      className={`group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-navy-900/10 transition duration-300 hover:-translate-y-1 hover:shadow-card-hover active:translate-y-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 motion-reduce:transform-none ${wide ? "md:grid md:grid-cols-2" : ""}`}
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-sky-100">
        {course.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mediaUrl(course.cover_url) ?? ""}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div aria-hidden="true" className="flex size-full items-center justify-center bg-gradient-to-br from-sky-100 to-sky-50">
            <span className="font-display text-5xl font-extrabold text-navy-900/15">{course.title.slice(0, 1)}</span>
          </div>
        )}
        <span className="absolute top-3 right-3 rounded-full bg-white/95 px-3 py-1 text-sm font-bold text-navy-900 shadow-sm">
          {coursePrice(course, t)}
        </span>
      </div>
      <div className={`flex flex-1 flex-col p-5 ${wide ? "md:justify-center md:p-10" : ""}`}>
        {course.category ? (
          <p className="text-xs font-semibold tracking-wide text-sky-600 uppercase">{course.category.name}</p>
        ) : null}
        <h3 className={`mt-1 font-display text-xl font-extrabold text-navy-900 ${wide ? "md:mt-2 md:text-3xl" : ""}`}>{course.title}</h3>
        {course.summary ? <p className={`mt-2 line-clamp-3 text-ink-muted ${wide ? "md:mt-3 md:text-lg md:leading-relaxed" : ""}`}>{course.summary}</p> : null}
        <p className={`mt-auto pt-4 text-sm text-ink-muted ${wide ? "md:mt-0" : ""}`}>
          {[courseFacts(course, t), course.level, course.language].filter(Boolean).join(" · ")}
        </p>
        {wide ? (
          <span className={buttonClasses("primary", "mt-6 self-start max-md:hidden")}>
            {t.list.viewCourse}
            <ButtonArrow />
          </span>
        ) : null}
      </div>
    </Link>
  );
}
