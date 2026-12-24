"use client";

import { useRef, useState } from "react";

import { fill } from "@/content";
import { formatMinutes, type Lesson } from "@/lib/api";

import type { CourseText } from "./types";
import { VideoPlayer } from "./video-player";

/** The course's lectures on its public page. Free previews open in a player. */
export function LessonList({ lessons, t }: { lessons: Lesson[]; t: CourseText }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [playing, setPlaying] = useState<Lesson | null>(null);

  function open(lesson: Lesson) {
    setPlaying(lesson);
    dialog.current?.showModal();
  }

  return (
    <>
      <ol className="divide-y divide-navy-900/10 overflow-hidden rounded-2xl bg-white ring-1 ring-navy-900/10">
        {lessons.map((lesson, index) => (
          <li key={lesson.id} className="flex flex-wrap items-center gap-4 p-4 sm:px-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-navy-900">{index + 1}</span>
            <div className="min-w-0 flex-[1_1_220px]">
              <p className="font-semibold text-ink">{lesson.title}</p>
              <p className="text-sm text-ink-muted">
                {[formatMinutes(lesson.duration_minutes, t.units), lesson.is_preview ? t.course.preview : null].filter(Boolean).join(" · ")}
              </p>
            </div>
            {lesson.video ? (
              <button
                type="button"
                onClick={() => open(lesson)}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-navy-900/20 px-4 text-sm font-semibold text-navy-900 transition hover:border-navy-900 hover:bg-sky-50 active:scale-95"
              >
                <span aria-hidden="true">▶</span> {t.course.watchPreview}
              </button>
            ) : (
              <span className="flex items-center gap-2 text-sm text-ink-muted">
                <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 fill-current">
                  <path d="M10 1a5 5 0 0 0-5 5v3H4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1V6a5 5 0 0 0-5-5Zm-3 8V6a3 3 0 1 1 6 0v3H7Z" />
                </svg>
                <span className="sr-only">{t.course.locked}</span>
              </span>
            )}
          </li>
        ))}
      </ol>
      <dialog
        ref={dialog}
        onClose={() => setPlaying(null)}
        aria-label={playing ? fill(t.learn.videoTitle, { title: playing.title }) : undefined}
        className="m-auto w-[calc(100%-2rem)] max-w-4xl rounded-3xl bg-paper p-0 text-ink shadow-2xl shadow-navy-950/30 backdrop:bg-navy-950/70 backdrop:backdrop-blur-sm"
      >
        {playing?.video ? (
          <div className="grid gap-4 p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-wide text-sky-600 uppercase">{t.course.preview}</p>
                <h2 className="font-display text-xl font-extrabold text-navy-900">{playing.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-2xl text-ink-muted hover:bg-sky-50 hover:text-navy-900"
                aria-label={t.course.closePreview}
              >
                ×
              </button>
            </div>
            <VideoPlayer video={playing.video} title={fill(t.learn.videoTitle, { title: playing.title })} fallback={t.learn.fileFallback} />
            {playing.description ? <p className="whitespace-pre-line text-ink-muted">{playing.description}</p> : null}
          </div>
        ) : null}
      </dialog>
    </>
  );
}
