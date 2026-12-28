"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { adminApi, PAGE_SIZE, type Page } from "@/lib/admin-api";
import { formatTimestamp, type AdminCourseDetail, type CourseCategory, type CourseStudent } from "@/lib/api";

import { roleAllows, useAdmin } from "../admin-context";
import { FormSkeleton, LoadError, TableSkeleton } from "../loading";
import { DangerButton, inputClass, Pager, PrimaryButton, SecondaryButton } from "../ui";
import { CourseForm } from "./course-form";
import { LessonsEditor } from "./lessons-editor";

function Students({ course }: { course: AdminCourseDetail }) {
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<Page<CourseStudent> | null>(null);
  const students = result?.items ?? null;
  const [error, setError] = useState<string | null>(null);
  const [granting, setGranting] = useState(false);
  const [grantError, setGrantError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const total = course.lessons.filter((lesson) => lesson.is_published).length;

  const load = useCallback(
    (number: number) =>
      adminApi
        .courseStudents(course.id, number)
        .then((loaded) => {
          // Removing the last student on the last page leaves that page empty.
          if (loaded.items.length === 0 && number > 0) setPage(number - 1);
          else setResult(loaded);
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Could not load students.")),
    [course.id],
  );

  async function grant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const email = String(new FormData(formElement).get("email") ?? "").trim();
    setGranting(true);
    setGrantError(null);
    try {
      await adminApi.grantCourseAccess(course.id, email);
      setPage(0);
      await load(0);
      setNotice(`${email} can now open this course.`);
      formElement.reset();
    } catch (err) {
      setGrantError(err instanceof Error ? err.message : "Could not give access.");
    } finally {
      setGranting(false);
    }
  }

  async function remove(student: CourseStudent) {
    try {
      await adminApi.removeCourseAccess(course.id, student.student_id);
      await load(page);
      setNotice(`${student.name} no longer has access.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not remove access.");
    } finally {
      setRemoving(null);
    }
  }

  useEffect(() => {
    load(page);
  }, [load, page]);

  return (
    <section aria-labelledby="students-heading" className="grid grid-cols-1 gap-4">
      <h2 id="students-heading" className="font-display text-2xl font-extrabold text-navy-900">
        Students {result ? <span className="text-ink-muted">({result.total})</span> : null}
      </h2>
      <form onSubmit={grant} className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-5 ring-1 ring-navy-900/10">
        <div className="grid flex-[1_1_260px] gap-1.5">
          <label htmlFor="grant-email" className="text-sm font-semibold text-ink">
            Give access by hand
          </label>
          <input id="grant-email" name="email" type="email" required placeholder="student@example.com" aria-describedby="grant-hint" className={inputClass} />
          <p id="grant-hint" className="text-sm text-ink-muted">
            For someone who paid in cash or by bank transfer, or who you&rsquo;re letting in free. They need an account on the website first. On a paid course, access lasts as long as a purchase would; for someone whose access has ended, this adds another period.
          </p>
        </div>
        <PrimaryButton type="submit" disabled={granting}>
          {granting ? "Adding…" : "Give access"}
        </PrimaryButton>
        {grantError ? <p role="alert" className="w-full text-sm text-red-700">{grantError}</p> : null}
      </form>
      <p aria-live="polite" className="text-sm text-ink-muted empty:hidden">
        {notice}
      </p>
      {error ? (
        <LoadError
          message={error}
          onRetry={() => {
            setError(null);
            load(page);
          }}
        />
      ) : null}
      {students === null && !error ? <TableSkeleton label="Loading students…" columns={6} minWidth="min-w-[760px]" rows={4} /> : null}
      {students?.length === 0 ? <p className="text-ink-muted">Nobody has joined this course yet.</p> : null}
      {students && students.length > 0 ? (
        <div className="relative overflow-x-auto rounded-2xl bg-white ring-1 ring-navy-900/10">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-navy-900/10 text-ink-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">Student</th>
                <th scope="col" className="px-4 py-3 font-semibold">Joined</th>
                <th scope="col" className="px-4 py-3 font-semibold">Access</th>
                <th scope="col" className="px-4 py-3 font-semibold">Progress</th>
                <th scope="col" className="px-4 py-3 font-semibold">Certificate</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.student_id} className="border-b border-navy-900/5 last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/admin/students/${student.student_id}`} className="font-medium text-ink hover:underline">
                      {student.name}
                    </Link>
                    <a href={`mailto:${student.email}`} className="block text-sky-600 hover:text-navy-900">
                      {student.email}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{formatTimestamp(student.enrolled_at)}</td>
                  <td className="px-4 py-3">
                    {student.expires_at === null ? (
                      <span className="text-ink-muted">No end date</span>
                    ) : new Date(student.expires_at) > new Date() ? (
                      <span className="text-ink-muted">Until {formatTimestamp(student.expires_at)}</span>
                    ) : (
                      <span className="font-semibold text-amber-800">Ended {formatTimestamp(student.expires_at)}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink">
                    {student.lessons_done} of {total}
                  </td>
                  <td className="px-4 py-3">
                    {student.certificate_code ? (
                      <a href={`/certificates/${student.certificate_code}`} target="_blank" rel="noreferrer" className="font-mono text-sky-600 hover:text-navy-900">
                        {student.certificate_code}
                      </a>
                    ) : (
                      <span className="text-ink-muted">Not yet</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {removing === student.student_id ? (
                      <span className="inline-flex flex-wrap items-center justify-end gap-2">
                        <DangerButton type="button" onClick={() => remove(student)}>
                          Remove
                        </DangerButton>
                        <SecondaryButton type="button" onClick={() => setRemoving(null)}>
                          Cancel
                        </SecondaryButton>
                      </span>
                    ) : (
                      <SecondaryButton type="button" onClick={() => setRemoving(student.student_id)} aria-label={`Remove ${student.name} from this course`}>
                        Remove…
                      </SecondaryButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {result ? <Pager page={page} pageSize={PAGE_SIZE} total={result.total} label="Students" onPage={setPage} /> : null}
    </section>
  );
}

export function EditCourse({ id }: { id: number }) {
  const router = useRouter();
  const { admin } = useAdmin();
  const [course, setCourse] = useState<AdminCourseDetail | null>(null);
  const [categories, setCategories] = useState<CourseCategory[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    Promise.all([adminApi.getCourse(id), adminApi.listCourseCategories()])
      .then(([loaded, categoryList]) => {
        setCourse(loaded);
        setCategories(categoryList);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the course."));
  }, [id, attempt]);

  async function remove() {
    setDeleting(true);
    try {
      await adminApi.deleteCourse(id);
      router.push("/admin/courses");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the course.");
      setDeleting(false);
      setConfirming(false);
    }
  }

  if (error && !course) {
    return (
      <LoadError
        className="mx-auto max-w-4xl"
        message={error}
        onRetry={() => {
          setError(null);
          setAttempt((number) => number + 1);
        }}
      />
    );
  }
  if (!course) return <FormSkeleton label="Loading course…" width="max-w-4xl" />;

  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-10">
      <div>
        <Link href="/admin/courses" className="text-sm font-semibold text-sky-600 hover:text-navy-900">
          ← Courses
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-extrabold text-navy-900">{course.title}</h1>
            <p className="mt-1 text-ink-muted">
              {course.is_published ? "Live on the website" : "Hidden from the website"} · {course.enrollment_count}{" "}
              {course.enrollment_count === 1 ? "student" : "students"}
            </p>
          </div>
          {course.is_published ? (
            <a href={`/courses/${course.slug}`} target="_blank" rel="noreferrer" className="min-h-11 content-center text-sm font-semibold text-sky-600 hover:text-navy-900">
              View on the website ↗
            </a>
          ) : null}
        </div>
      </div>

      <section aria-labelledby="details-heading" className="grid gap-4">
        <h2 id="details-heading" className="font-display text-2xl font-extrabold text-navy-900">
          Details
        </h2>
        <p aria-live="polite" className="text-sm text-ink-muted empty:hidden">
          {notice}
        </p>
        <CourseForm
          key={course.updated_at}
          course={course}
          categories={categories}
          submitLabel="Save details"
          onSave={async (form) => {
            setCourse(await adminApi.updateCourse(id, form));
            setNotice("Course details saved.");
          }}
        />
      </section>

      <LessonsEditor course={course} onChange={setCourse} />

      {roleAllows(admin.role, "manager") ? <Students course={course} /> : null}

      <section aria-labelledby="delete-heading" className="grid gap-3 rounded-2xl border border-red-200 bg-white p-6">
        <h2 id="delete-heading" className="font-display text-xl font-extrabold text-navy-900">
          Delete this course
        </h2>
        <p className="text-ink-muted">
          This removes the course, its lectures and students&rsquo; progress. Certificates already issued stay valid. To take the course off the website for now, turn off &ldquo;Show on the website&rdquo; instead: students who already joined keep it. A course can&rsquo;t be deleted while students who paid can still watch it.
        </p>
        {confirming ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold text-ink">Delete {course.title} for good?
              {course.enrollment_count > 0
                ? ` ${course.enrollment_count} ${course.enrollment_count === 1 ? "student has" : "students have"} joined it and will lose it.`
                : ""}
            </span>
            <DangerButton type="button" onClick={remove} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete course"}
            </DangerButton>
            <SecondaryButton type="button" onClick={() => setConfirming(false)}>
              Cancel
            </SecondaryButton>
          </div>
        ) : (
          <div>
            <SecondaryButton type="button" onClick={() => setConfirming(true)}>
              Delete course…
            </SecondaryButton>
          </div>
        )}
        {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      </section>
    </div>
  );
}
