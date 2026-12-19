"use client";

import { useEffect, useRef } from "react";

import { formatDate, mediaUrl, photoAlt, type GalleryPhoto } from "@/lib/api";

export function Lightbox({
  photos,
  index,
  onClose,
  onIndexChange,
}: {
  photos: GalleryPhoto[];
  index: number;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const photo = photos[index];
  const count = photos.length;

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  function go(step: number) {
    onIndexChange((index + step + count) % count);
  }

  const meta = [photo.category?.name, photo.programme, formatDate(photo.taken_on)].filter(Boolean).join(" · ");

  return (
    <dialog
      ref={dialog}
      aria-label={photo.caption || "Photo"}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") go(1);
        if (event.key === "ArrowLeft") go(-1);
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
      className="m-0 h-full max-h-none w-full max-w-none bg-navy-950/95 p-0 text-white backdrop:bg-transparent"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <p className="text-sm text-white/70" aria-live="polite">
            {index + 1} of {count}
          </p>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label="Close"
            autoFocus
            className="inline-flex size-11 items-center justify-center rounded-full text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={photo.id}
            src={mediaUrl(photo.image_url) ?? ""}
            alt={photoAlt(photo)}
            width={photo.width}
            height={photo.height}
            className="max-h-full w-auto max-w-full rounded-lg object-contain"
          />
          {count > 1 ? (
            <>
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Previous photo"
                className="absolute left-2 inline-flex size-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white sm:left-5"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next photo"
                className="absolute right-2 inline-flex size-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white sm:right-5"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
            </>
          ) : null}
        </div>

        <div className="mx-auto w-full max-w-3xl px-5 pt-4 pb-6 text-center">
          {photo.caption ? <p className="font-display text-lg font-extrabold">{photo.caption}</p> : null}
          {photo.description ? <p className="mt-1 text-white/80">{photo.description}</p> : null}
          {meta ? <p className="mt-2 text-sm text-sky-100">{meta}</p> : null}
        </div>
      </div>
    </dialog>
  );
}
