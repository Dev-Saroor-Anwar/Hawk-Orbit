"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";

import { adminApi } from "@/lib/admin-api";
import { formatMinutes, type AdminCourseDetail, type AdminLesson } from "@/lib/api";

import { DangerButton, Field, inputClass, PrimaryButton, SecondaryButton } from "../ui";

const providerLabel = { youtube: "YouTube", vimeo: "Vimeo", drive: "Google Drive", file: "Video file link", upload: "Uploaded video" };

type Uploads = { enabled: boolean; maxMb: number };

function formatSize(bytes: number): string {
  return bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
}

/** Checks the chosen file's size before a long upload starts. Returns an error message, or null. */
function checkFile(form: FormData, uploads: Uploads): string | null {
  const file = form.get("video");
  if (!(file instanceof File) || !file.name) return null;
  if (file.size > uploads.maxMb * 1024 ** 2) return `That file is ${formatSize(file.size)}. Videos can be up to ${uploads.maxMb} MB.`;
  return null;
}

function hasNewFile(form: FormData): boolean {
  const file = form.get("video");
  return file instanceof File && Boolean(file.name);
}

/** A bar that fills while a video uploads. */
function UploadProgress({ fraction }: { fraction: number }) {
  const percent = Math.round(fraction * 100);
  return (
    <div className="grid gap-2">
      <p className="text-sm font-semibold text-ink" aria-hidden="true">
        {percent < 100 ? `Uploading video… ${percent}%` : "Saving the video…"}
      </p>
      <div role="progressbar" aria-label="Video upload" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2.5 overflow-hidden rounded-full bg-sky-100">
        <div className="h-full rounded-full bg-navy-900 transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-sm text-ink-muted">Keep this page open until the upload finishes.</p>
    </div>
  );
}

function prepare(form: FormData): FormData {
  form.set("is_preview", form.get("is_preview") ? "true" : "false");
  form.set("is_published", form.get("is_published") ? "true" : "false");
  form.set("duration_minutes", String(Number(form.get("duration_minutes") || 0)));
  return form;
}

function VideoSource({ lesson, idPrefix, uploads }: { lesson?: AdminLesson; idPrefix: string; uploads: Uploads }) {
  const startWithUpload = lesson ? Boolean(lesson.video_file) || (!lesson.video_url && uploads.enabled) : uploads.enabled;
  const [source, setSource] = useState<"upload" | "link">(startWithUpload ? "upload" : "link");
  const [chosen, setChosen] = useState<string | null>(null);

  /** Fills in the length from the file, if it's still empty. */
  function fileChosen(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    const duration = event.currentTarget.form?.elements.namedItem("duration_minutes");
    setChosen(file ? `${file.name} (${formatSize(file.size)})` : null);
    if (!file || !(duration instanceof HTMLInputElement) || duration.value) return;
    const probe = document.createElement("video");
    const url = URL.createObjectURL(file);
    probe.preload = "metadata";
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration) && !duration.value) duration.value = String(Math.max(1, Math.round(probe.duration / 60)));
      URL.revokeObjectURL(url);
    };
    probe.onerror = () => URL.revokeObjectURL(url);
    probe.src = url;
  }

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-semibold text-ink">Video</legend>
      <div className="flex flex-wrap gap-2" role="radiogroup">
        {(
          [
            ["upload", "Upload a video file"],
            ["link", "Paste a link"],
          ] as const
        ).map(([value, label]) => (
          <label
            key={value}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 ring-navy-900/15 has-[:checked]:bg-navy-900 has-[:checked]:text-white has-[:checked]:ring-navy-900"
          >
            <input type="radio" name={`${idPrefix}-source`} value={value} checked={source === value} onChange={() => setSource(value)} className="sr-only" />
            {label}
          </label>
        ))}
      </div>
      {source === "upload" ? (
        uploads.enabled ? (
          <div className="grid gap-2">
            {lesson?.video_file ? (
              <p className="text-sm text-ink">
                Current file: <span className="font-semibold">{lesson.video_file.name}</span> ({formatSize(lesson.video_file.size_bytes)}). Choose another file only to replace it.
              </p>
            ) : null}
            <label htmlFor={`${idPrefix}-file`} className="sr-only">
              Video file
            </label>
            <input
              id={`${idPrefix}-file`}
              name="video"
              type="file"
              accept="video/mp4,video/webm,video/quicktime,.mp4,.m4v,.mov,.webm"
              required={!lesson?.video_file}
              onChange={fileChosen}
              aria-describedby={`${idPrefix}-file-hint`}
              className="block w-full text-sm text-ink file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-sky-100 file:px-5 file:font-semibold file:text-navy-900 hover:file:bg-sky-200"
            />
            {chosen ? <p className="text-sm text-ink-muted">Selected: {chosen}</p> : null}
            <p id={`${idPrefix}-file-hint`} className="text-sm text-ink-muted">
              MP4 (best), MOV or WebM, up to {uploads.maxMb} MB. Only students with current access can play it. There is no public link to the file.
            </p>
          </div>
        ) : (
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Video uploads aren&rsquo;t set up on the server yet. In production they need a private storage bucket (S3_PRIVATE_BUCKET). Paste a link for now.
          </p>
        )
      ) : (
        <div className="grid gap-2">
          <label htmlFor={`${idPrefix}-video`} className="sr-only">
            Video link
          </label>
          <input
            id={`${idPrefix}-video`}
            name="video_url"
            type="url"
            required
            maxLength={500}
            placeholder="https://youtu.be/…"
            defaultValue={lesson?.video_url}
            aria-describedby={`${idPrefix}-video-hint`}
            className={inputClass}
          />
          {lesson?.video_file ? <input type="hidden" name="remove_video" value="true" /> : null}
          <p id={`${idPrefix}-video-hint`} className="text-sm text-ink-muted">
            A YouTube, Vimeo or Google Drive link, or a direct https link to an .mp4 or .webm file. On YouTube, set the video to Unlisted. Links can be shared by anyone who has them, so upload the file if it must stay private.
            {lesson?.video_file ? " Saving with a link deletes the uploaded file." : ""}
          </p>
        </div>
      )}
    </fieldset>
  );
}

function LessonFields({ lesson, idPrefix, uploads }: { lesson?: AdminLesson; idPrefix: string; uploads: Uploads }) {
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
      <VideoSource lesson={lesson} idPrefix={idPrefix} uploads={uploads} />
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
  uploads,
}: {
  lesson: AdminLesson;
  index: number;
  count: number;
  uploads: Uploads;
  onChange: (course: AdminCourseDetail, notice: string) => void;
  onMove: (from: number, to: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = prepare(new FormData(event.currentTarget));
    const tooBig = checkFile(form, uploads);
    if (tooBig) {
      setError(tooBig);
      return;
    }
    setBusy(true);
    setError(null);
    if (hasNewFile(form)) setProgress(0);
    try {
      const course = await adminApi.updateLesson(lesson.id, form, setProgress);
      setEditing(false);
      onChange(course, "Lecture saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the lecture.");
    } finally {
      setBusy(false);
      setProgress(null);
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
          <LessonFields lesson={lesson} idPrefix={`lesson-${lesson.id}`} uploads={uploads} />
          {progress !== null ? <UploadProgress fraction={progress} /> : null}
          {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
          <div className="flex gap-3">
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save lecture"}
            </PrimaryButton>
            <SecondaryButton type="button" onClick={() => setEditing(false)} disabled={busy}>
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
  const [progress, setProgress] = useState<number | null>(null);
  const uploads: Uploads = { enabled: course.video_uploads_enabled, maxMb: course.max_video_upload_mb };

  function changed(updated: AdminCourseDetail, message: string) {
    onChange(updated);
    setNotice(message);
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = prepare(new FormData(formElement));
    const tooBig = checkFile(form, uploads);
    if (tooBig) {
      setError(tooBig);
      return;
    }
    setBusy(true);
    setError(null);
    if (hasNewFile(form)) setProgress(0);
    try {
      const updated = await adminApi.addLesson(course.id, form, setProgress);
      formElement.reset();
      changed(updated, "Lecture added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the lecture.");
    } finally {
      setBusy(false);
      setProgress(null);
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
              uploads={uploads}
            />
          ))}
        </ol>
      ) : null}
      {adding ? (
        <form onSubmit={add} aria-labelledby="new-lesson-heading" className="grid gap-5 rounded-2xl bg-white p-6 ring-1 ring-navy-900/10">
          <h3 id="new-lesson-heading" className="font-display text-lg font-extrabold text-navy-900">
            New lecture
          </h3>
          <LessonFields idPrefix="new-lesson" uploads={uploads} />
          {progress !== null ? <UploadProgress fraction={progress} /> : null}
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
