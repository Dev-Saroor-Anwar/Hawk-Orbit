"use client";

import { useId, useRef } from "react";

import { TeamPhoto } from "./team-photo";

/**
 * The button on a team member's card, and the pop-up it opens with their photo, position
 * and whole description. The button covers the card, so a tap anywhere on it works.
 */
export function TeamDialog({
  name,
  position,
  description,
  lang,
  photo,
  readMore,
  close,
}: {
  name: string;
  position: string | null;
  description: string;
  lang?: string;
  photo: string | null;
  readMore: string;
  close: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${readMore}: ${name}`}
        onClick={() => dialog.current?.showModal()}
        className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-sky-600 transition-colors after:absolute after:inset-0 after:rounded-2xl hover:text-navy-900"
      >
        {readMore}
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={id}
        // Only a click on the dimmed page around the pop-up lands on the dialog itself.
        onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto overscroll-contain rounded-3xl bg-paper p-0 text-ink shadow-2xl shadow-navy-950/30 backdrop:bg-navy-950/50 backdrop:backdrop-blur-sm open:animate-[dialog-in_200ms_ease-out]"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-navy-900/10 bg-paper/95 px-6 py-5 backdrop-blur sm:px-8">
          <div>
            <h2 id={id} className="font-display text-2xl font-extrabold text-navy-900">
              {name}
            </h2>
            {position ? <p className="mt-1 font-semibold text-sky-600">{position}</p> : null}
          </div>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label={close}
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-navy-900 transition hover:bg-sky-100 active:scale-95 focus-visible:outline-2 focus-visible:outline-sky-500"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="grid gap-6 px-6 py-6 sm:grid-cols-[15rem_1fr] sm:items-start sm:gap-8 sm:px-8 sm:py-8">
          <div className="relative mx-auto aspect-[4/5] w-52 overflow-hidden rounded-2xl bg-sky-100 shadow-photo sm:w-full">
            <TeamPhoto name={name} photo={photo} sizes="15rem" />
          </div>
          <p lang={lang} className="text-justify leading-relaxed hyphens-auto whitespace-pre-line text-ink-muted">
            {description}
          </p>
        </div>
      </dialog>
    </>
  );
}
