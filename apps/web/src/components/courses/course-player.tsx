"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { buttonClasses, ButtonArrow } from "@/components/button-link";
import { Outage } from "@/components/outage";
import { PlayerSkeleton } from "@/components/page-skeletons";
import { fill } from "@/content";
import { localizePath, type Locale } from "@/i18n/config";
import { ApiError } from "@/lib/admin-api";
import { formatMinutes, formatPrice, formatTimestamp, type LearnCourse } from "@/lib/api";
import { studentApi } from "@/lib/student-api";

import type { CourseText } from "./types";
import { VideoPlayer } from "./video-player";
import { openWatchRecord } from "./watch-record";

type Load = { kind: "loading" } | { kind: "signed-out" } | { kind: "not-enrolled" } | { kind: "error" } | { kind: "ready" };

function CheckIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={`${className} fill-current`}>
      <path d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0Z" />
    </svg>
  );
}

/** The page where an enrolled student watches a course, lecture by lecture. */
export function CoursePlayer({ slug, locale, t }: { slug: string; locale: Locale; t: CourseText }) {
  const [course, setCourse] = useState<LearnCourse | null>(null);
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [skipped, setSkipped] = useState(false);
  // Uploaded lectures whose video failed: once, so it got a fresh link, and for good.
  const [failures, setFailures] = useState<Record<number, number>>({});
  // The uploaded lecture that has just played to the end, so saving it can be tried again.
  const [played, setPlayed] = useState<number | null>(null);
  const coursePath = localizePath(locale, `/courses/${slug}`);

  useEffect(() => {
    studentApi
      .course(slug)
      .then((loaded) => {
        setCourse(loaded);
        setCurrentId((loaded.lessons.find((lesson) => !lesson.is_done) ?? loaded.lessons[0])?.id ?? null);
        setLoad({ kind: "ready" });
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) setLoad({ kind: "signed-out" });
        else if (err instanceof ApiError && (err.status === 403 || err.status === 404)) setLoad({ kind: "not-enrolled" });
        else setLoad({ kind: "error" });
      });
  }, [slug, attempt]);

  if (load.kind === "loading") return <PlayerSkeleton label={t.learn.loading} />;
  if (load.kind === "error") {
    return (
      <Outage
        locale={locale}
        heading="h1"
        onRetry={() => {
          setLoad({ kind: "loading" });
          setAttempt((number) => number + 1);
        }}
      />
    );
  }
  if (load.kind !== "ready" || !course) {
    const message = load.kind === "signed-out" ? t.learn.signInPrompt : t.learn.notEnrolled;
    return (
      <div className="mx-auto grid max-w-md justify-items-center gap-5 py-16 text-center">
        <p className="text-lg text-ink-muted">{message}</p>
        {load.kind === "signed-out" ? (
          <Link href={`${localizePath(locale, "/account")}?next=${encodeURIComponent(`/courses/${slug}/learn`)}`} className={buttonClasses("primary")}>
            {t.account.signIn}
          </Link>
        ) : null}
        {load.kind === "not-enrolled" ? (
          <Link href={coursePath} className={buttonClasses("primary")}>
            {t.learn.goToCourse}
          </Link>
        ) : null}
      </div>
    );
  }

  const lessons = course.lessons;
  const index = Math.max(0, lessons.findIndex((lesson) => lesson.id === currentId));
  const lesson = lessons[index];
  const { lessons_done: done, lesson_count: total, certificate } = course.progress;
  const percent = total ? Math.round((done / total) * 100) : 0;
  const { active, expires_at: expiresAt } = course.access;
  const endDate = expiresAt ? formatTimestamp(expiresAt, t.dateLocale) : "";

  async function markDone() {
    if (!lesson || lesson.is_done) return;
    setMarking(true);
    setError(null);
    try {
      const updated = await studentApi.completeLesson(slug, lesson.id);
      setCourse(updated);
      openWatchRecord(lesson.id).clear();
      const nextLesson = updated.lessons[index + 1];
      if (nextLesson && !updated.progress.certificate) goTo(nextLesson.id);
    } catch (err) {
      setError(err instanceof ApiError && err.status !== 0 ? t.errors.general : t.errors.network);
    } finally {
      setMarking(false);
    }
  }

  function goTo(id: number) {
    setCurrentId(id);
    setSkipped(false);
    setError(null);
  }

  /** Video links stop working after a few hours, so the first failure asks for a new one. */
  async function videoFailed(id: number) {
    const before = failures[id] ?? 0;
    if (before === 0) {
      try {
        setCourse(await studentApi.course(slug));
      } catch {
        setError(t.errors.network);
        return;
      }
    }
    setFailures((all) => ({ ...all, [id]: before + 1 }));
  }

  // An uploaded lecture counts when it has played to the end. One that can't play at all
  // keeps the button, so a bad file never stands between a student and their certificate.
  const broken = lesson ? (failures[lesson.id] ?? 0) > 1 : false;
  const countsAtEnd = lesson?.video?.provider === "upload" && !broken && played !== lesson.id;

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {/* A course hidden from the website has no public page to go back to. */}
          <Link
            href={course.is_published ? coursePath : localizePath(locale, "/account")}
            className="text-sm font-semibold text-sky-600 hover:text-navy-900"
          >
            ← {course.is_published ? t.learn.backToCourse : t.list.myLearning}
          </Link>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-navy-900 sm:text-4xl">{course.title}</h1>
        </div>
        <div className="w-full max-w-xs">
          <p className="text-sm font-semibold text-ink">{fill(t.learn.progress, { done, total })}</p>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={t.learn.lectures} className="mt-2 h-2.5 overflow-hidden rounded-full bg-sky-100">
            <div className="h-full rounded-full bg-navy-900 transition-[width] duration-500" style={{ width: `${percent}%` }} />
          </div>
          {active && expiresAt ? <p className="mt-2 text-xs text-ink-muted">{fill(t.learn.accessUntil, { date: endDate })}</p> : null}
        </div>
      </div>

      {!active ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-amber-50 p-6 ring-1 ring-amber-200 sm:p-8">
          <div className="max-w-2xl">
            <p className="font-display text-2xl font-extrabold text-navy-900">{t.learn.expiredTitle}</p>
            <p className="mt-1 text-ink-muted">
              {course.is_published
                ? fill(t.learn.expiredBody, { date: endDate, price: formatPrice(course.access.renewal_price_inr), months: course.access.access_months })
                : fill(t.course.accessEnded, { date: endDate })}
            </p>
          </div>
          {course.is_published ? (
            <Link href={coursePath} className={buttonClasses("primary")}>
              {t.learn.renew}
              <ButtonArrow />
            </Link>
          ) : null}
        </div>
      ) : null}

      {certificate ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-navy-900 p-6 text-white shadow-panel sm:p-8">
          <div>
            <p className="font-display text-2xl font-extrabold">{t.learn.finishedTitle}</p>
            <p className="mt-1 text-white/80">{t.learn.finishedBody}</p>
          </div>
          <Link href={localizePath(locale, `/certificates/${certificate.code}`)} className={buttonClasses("light")}>
            {t.learn.viewCertificate}
            <ButtonArrow />
          </Link>
        </div>
      ) : null}

      {lesson ? (
        <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
          <div className="grid gap-5">
            {lesson.video ? (
              <VideoPlayer
                key={`${lesson.id}-${failures[lesson.id] ?? 0}`}
                video={lesson.video}
                title={fill(t.learn.videoTitle, { title: lesson.title })}
                fallback={t.learn.fileFallback}
                onEnded={() => {
                  setPlayed(lesson.id);
                  markDone();
                }}
                tracking={
                  lesson.is_done || broken
                    ? undefined
                    : { lessonId: lesson.id, onSkipped: () => setSkipped(true), onBroken: () => videoFailed(lesson.id) }
                }
              />
            ) : !active ? (
              <div className="flex aspect-video w-full items-center justify-center rounded-2xl bg-navy-950 p-6 text-center text-white/80 shadow-photo">
                <p className="flex items-center gap-2 font-semibold">
                  <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 fill-current">
                    <path d="M10 2a4 4 0 0 0-4 4v2H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-1V6a4 4 0 0 0-4-4Zm-2 6V6a2 2 0 1 1 4 0v2H8Z" />
                  </svg>
                  {course.is_published ? t.learn.locked : t.learn.expiredTitle}
                </p>
              </div>
            ) : null}
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm text-ink-muted">{fill(t.learn.lectureNumber, { index: index + 1, count: lessons.length })}</p>
                <h2 className="font-display text-2xl font-extrabold text-navy-900">{lesson.title}</h2>
              </div>
              {lesson.is_done ? (
                <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-50 px-5 text-sm font-semibold text-emerald-800">
                  <CheckIcon /> {t.learn.watched}
                </span>
              ) : !active ? null : countsAtEnd ? (
                <p className="max-w-xs text-sm text-ink-muted">{t.learn.countsAtEnd}</p>
              ) : (
                <button type="button" onClick={markDone} disabled={marking} className={buttonClasses("primary", "disabled:cursor-wait disabled:opacity-70")}>
                  {marking ? t.learn.marking : t.learn.markDone}
                </button>
              )}
            </div>
            {skipped && !lesson.is_done ? (
              <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t.learn.skipped}</p>
            ) : null}
            {broken ? <p role="alert" className="text-sm text-red-700">{t.learn.fileFallback}</p> : null}
            {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
            {lesson.description ? <p className="max-w-3xl whitespace-pre-line text-ink-muted">{lesson.description}</p> : null}
            <div className="flex flex-wrap justify-between gap-3 border-t border-navy-900/10 pt-5">
              {index > 0 ? (
                <button type="button" onClick={() => goTo(lessons[index - 1].id)} className={buttonClasses("secondary")}>
                  ← {t.learn.previous}
                </button>
              ) : (
                <span />
              )}
              {index < lessons.length - 1 ? (
                <button type="button" onClick={() => goTo(lessons[index + 1].id)} className={buttonClasses("secondary")}>
                  {t.learn.next} →
                </button>
              ) : null}
            </div>
          </div>

          <nav aria-label={t.learn.lectures} className="overflow-hidden rounded-2xl bg-white ring-1 ring-navy-900/10 lg:sticky lg:top-24">
            <h2 className="border-b border-navy-900/10 px-5 py-4 font-display text-lg font-extrabold text-navy-900">{t.learn.lectures}</h2>
            <ol className="max-h-[60vh] overflow-y-auto">
              {lessons.map((item, itemIndex) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => goTo(item.id)}
                    aria-current={item.id === lesson.id ? "true" : undefined}
                    className="flex min-h-14 w-full items-center gap-3 border-b border-navy-900/5 px-5 py-3 text-left transition hover:bg-sky-50 aria-[current=true]:bg-sky-100"
                  >
                    <span
                      className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${item.is_done ? "bg-emerald-600 text-white" : "bg-sky-100 text-navy-900"}`}
                    >
                      {item.is_done ? <CheckIcon className="size-3.5" /> : itemIndex + 1}
                      {item.is_done ? <span className="sr-only">{t.learn.watched}</span> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{item.title}</span>
                      {item.duration_minutes ? <span className="block text-xs text-ink-muted">{formatMinutes(item.duration_minutes, t.units)}</span> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      ) : (
        <p className="text-ink-muted">{t.course.noLectures}</p>
      )}
    </div>
  );
}
