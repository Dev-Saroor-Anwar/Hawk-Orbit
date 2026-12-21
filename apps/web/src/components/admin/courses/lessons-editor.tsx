"use client";

import { useState, type FormEvent } from "react";

import { adminApi } from "@/lib/admin-api";
import { formatMinutes, type AdminCourseDetail, type AdminLesson } from "@/lib/api";

import { DangerButton, Field, inputClass, PrimaryButton, SecondaryButton } from "../ui";

const providerLabel = { youtube: "YouTube", vimeo: "Vimeo", drive: "Google Drive", file: "Video file" };

function prepare(form: FormData): FormData {
  form.set("is_preview", form.get("is_preview") ? "true" : "false");
  form.set("is_published", form.get("is_published") ? "true" : "false");
  form.set("duration_minutes", String(Number(form.get("duration_minutes") || 0)));
  return form;
}

function LessonFields({ lesson, idPrefix }: { lesson?: AdminLesson; idPrefix: string }) {
  return (
    <>
      <div className="grid items-start gap-5 sm:grid-cols-[1fr_9rem]">
        <Field label="Lecture title" htmlFor={`${idPrefix}-title`}>
          <input id={`${idPrefix}-title`} name="title" required maxLength={150} defaultValue={lesson?.title} className={inputClass} />
        </Field>
        <Field label="Length (minutes)" htmlFor={`${idPrefix}-duration`} optional>
          <input id={`${idPrefix}-duration`} name="duration_minutes" type="number" min={0} max={1000} defaultValue={lesson?.duration_minutes || ""} className={inputClass} />
        </Field>
      </div>
      <Field
        label="Video link"
        htmlFor={`${idPrefix}-video`}
        hint="A YouTube, Vimeo or Google Drive link, or a direct https link to an .mp4 or .webm file. On YouTube, set the video to Unlisted so only students find it."
      >
        <input id={`${idPrefix}-video`} name="video_url" type="url" required maxLength={500} placeholder="https://youtu.be/…" defaultValue={lesson?.video_url} className={inputClass} />
      </Field>
      <Field label="Notes for students" htmlFor={`${idPrefix}-description`} optional hint="Shown under the video.">
        <textarea id={`${idPrefix}-description`} name="description" rows={3} maxLength={10000} defaultValue={lesson?.description} className={inputClass} />
      </Field>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <label className="flex items-start gap-3">
          <input type="checkbox" name="is_preview" defaultChecked={lesson?.is_preview ?? false} className="mt-1 size-5 accent-navy-900" />
          <span>
            <span className="font-semibold text-ink">Free preview</span>
            <span className="block text-sm text-ink-muted">Anyone can watch it on the course page.</span>
          </span>
        </label>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="is_published" defaultChecked={lesson?.is_published ?? true} className="mt-1 size-5 accent-navy-900" />
          <span>
            <span className="font-semibold text-ink">Show to students</span>
            <span className="block text-sm text-ink-muted">Hidden lectures don&rsquo;t count towards the certificate.</span>
          </span>
        </label>
      </div>
    </>
  );
}

function LessonRow({
  lesson,
  index,
  count,
  onChange,
  onMove,
}: {
  lesson: AdminLesson;
  index: number;
  count: number;
  onChange: (course: AdminCourseDetail, notice: string) => void;
  onMove: (from: number, to: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const course = await adminApi.updateLesson(lesson.id, prepare(new FormData(event.currentTarget)));
      setEditing(false);
      onChange(course, "Lecture saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the lecture.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      onChange(await adminApi.deleteLesson(lesson.id), `${lesson.title} was deleted.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the lecture.");
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <li className="rounded-2xl bg-white p-5 ring-2 ring-sky-500/40">
        <form onSubmit={save} className="grid gap-5">
          <LessonFields lesson={lesson} idPrefix={`lesson-${lesson.id}`} />
          {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
          <div className="flex gap-3">
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save lecture"}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setEditing(false)}>
              Cancel
            </SecondaryButton>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-navy-900/10">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-navy-900">{index + 1}</span>
      <div className="min-w-0 flex-[1_1_240px]">
        <p className="font-semibold text-ink">{lesson.title}</p>
        <p className="text-sm text-ink-muted">
          {[
            lesson.video ? providerLabel[lesson.video.provider] : "Video link not recognised",
            formatMinutes(lesson.duration_minutes),
            lesson.is_preview ? "Free preview" : null,
            lesson.is_published ? null : "Hidden",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-ink">Delete this lecture? Students&rsquo; progress on it is removed too.</span>
          <DangerButton type="button" onClick={remove} disabled={busy}>
            {busy ? "Deleting…" : "Delete"}
          </DangerButton>
          <SecondaryButton type="button" onClick={() => setConfirming(false)}>
            Cancel
          </SecondaryButton>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <SecondaryButton type="button" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${lesson.title} up`}>
            ↑
          </SecondaryButton>
          <SecondaryButton type="button" disabled={index === count - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${lesson.title} down`}>
            ↓
          </SecondaryButton>
          <SecondaryButton type="button" onClick={() => setEditing(true)} aria-label={`Edit ${lesson.title}`}>
            Edit
          </SecondaryButton>
          <SecondaryButton type="button" onClick={() => setConfirming(true)} aria-label={`Delete ${lesson.title}`}>
            Delete
          </SecondaryButton>
        </div>
      )}
      {error ? <p role="alert" className="w-full text-sm text-red-700">{error}</p> : null}
    </li>
  );
}

export function LessonsEditor({ course, onChange }: { course: AdminCourseDetail; onChange: (course: AdminCourseDetail) => void }) {
  const [adding, setAdding] = useState(course.lessons.length === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function changed(updated: AdminCourseDetail, message: string) {
    onChange(updated);
    setNotice(message);
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setError(null);
    try {
      const updated = await adminApi.addLesson(course.id, prepare(new FormData(formElement)));
      formElement.reset();
      changed(updated, "Lecture added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the lecture.");
    } finally {
      setBusy(false);
    }
  }

  async function move(from: number, to: number) {
    const ids = course.lessons.map((lesson) => lesson.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    try {
      changed(await adminApi.reorderLessons(course.id, ids), "Order saved.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not change the order.");
    }
  }

  return (
    <section aria-labelledby="lessons-heading" className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="lessons-heading" className="font-display text-2xl font-extrabold text-navy-900">
            Video lectures
          </h2>
          <p className="text-ink-muted">Students watch these in order and get their certificate after the last one.</p>
        </div>
        {!adding ? (
          <PrimaryButton type="button" onClick={() => setAdding(true)}>
            Add lecture
          </PrimaryButton>
        ) : null}
      </div>
      <p aria-live="polite" className="text-sm text-ink-muted empty:hidden">
        {notice}
      </p>
      {course.lessons.length > 0 ? (
        <ol className="grid gap-3">
          {course.lessons.map((lesson, index) => (
            <LessonRow
              key={`${lesson.id}-${lesson.sort_order}-${lesson.title}`}
              lesson={lesson}
              index={index}
              count={course.lessons.length}
              onChange={changed}
              onMove={move}
            />
          ))}
        </ol>
      ) : null}
      {adding ? (
        <form onSubmit={add} aria-labelledby="new-lesson-heading" className="grid gap-5 rounded-2xl bg-white p-6 ring-1 ring-navy-900/10">
          <h3 id="new-lesson-heading" className="font-display text-lg font-extrabold text-navy-900">
            New lecture
          </h3>
          <LessonFields idPrefix="new-lesson" />
          {error ? (
            <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </p>
          ) : null}
          <div className="flex gap-3">
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? "Adding…" : "Add lecture"}
            </PrimaryButton>
            {course.lessons.length > 0 ? (
              <SecondaryButton type="button" onClick={() => setAdding(false)}>
                Done
              </SecondaryButton>
            ) : null}
          </div>
        </form>
      ) : null}
    </section>
  );
}
